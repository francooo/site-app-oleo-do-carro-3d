/* eslint-disable react/no-unknown-property -- props de three.js (react-three-fiber), não do DOM */
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Canvas, useFrame, useThree } from "@react-three/fiber/native";
import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

import type { EngineScene, FillPoint, FluidCode, ScenePart, Vec3 } from "@/lib/api";
import { colors } from "@/theme";

import { FluidIcon } from "./ui";

// Cofre do motor em 3D no celular — a MESMA cena da web
// (components/fluids/engine-bay-3d.tsx), montada dos dados que a API devolve
// (lib/domain/engine-scene.ts). Arrastar gira, pinça aproxima; tocar num
// rótulo aproxima a câmera no ponto e abre o fluido.

const ACCENT = "#f0a64a";
const LABEL_LIFT = 0.2;
// Limites iguais aos OrbitControls da web.
const LIMITS = { minR: 0.7, maxR: 3.8, minPhi: 0.2, maxPhi: 1.3, minTheta: -1.2, maxTheta: 1.2 };

/** Onde o marcador do ponto fica (logo acima da tampa ou da argola). */
function anchorOf(p: FillPoint): Vec3 {
  if (p.kind === "dipstick") return [p.position[0], p.position[1] + 0.06, p.position[2]];
  const [x, y, z] = p.position;
  return [x, y + p.size[1] + 0.05, z];
}

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

/**
 * Câmera em órbita ao redor do alvo (o equivalente aos OrbitControls da web).
 * Estado mutável fora do React: gestos e o laço de quadros mexem aqui sem
 * re-render a cada movimento.
 */
class OrbitCamera {
  target: THREE.Vector3;
  radius: number;
  theta: number;
  phi: number;
  private start = { theta: 0, phi: 0, radius: 0 };
  /** Animação até um ponto (ou de volta ao início); gesto cancela. */
  private goal: { target: THREE.Vector3; radius: number } | null = null;
  private placed = false;

  constructor(private home: { position: Vec3; target: Vec3 }) {
    const t = new THREE.Vector3(...home.target);
    const offset = new THREE.Vector3(...home.position).sub(t);
    this.target = t;
    this.radius = offset.length();
    this.phi = Math.acos(offset.y / this.radius);
    this.theta = Math.atan2(offset.x, offset.z);
  }

  focus(point: FillPoint | undefined) {
    this.goal = point
      ? { target: new THREE.Vector3(...anchorOf(point)), radius: 1.6 }
      : {
          target: new THREE.Vector3(...this.home.target),
          radius: new THREE.Vector3(...this.home.position).distanceTo(
            new THREE.Vector3(...this.home.target),
          ),
        };
  }

  beginGesture() {
    this.goal = null;
    this.start = { theta: this.theta, phi: this.phi, radius: this.radius };
  }

  rotate(dx: number, dy: number) {
    this.theta = clamp(this.start.theta - dx * 0.008, LIMITS.minTheta, LIMITS.maxTheta);
    this.phi = clamp(this.start.phi - dy * 0.008, LIMITS.minPhi, LIMITS.maxPhi);
  }

  zoom(scale: number) {
    this.radius = clamp(this.start.radius / scale, LIMITS.minR, LIMITS.maxR);
  }

  /** Um quadro: anima até o alvo (se houver) e posiciona a câmera. */
  apply(camera: THREE.Camera, delta: number) {
    const g = this.goal;
    if (g) {
      // Primeiro quadro: posiciona direto (sem deslizar da origem).
      const t = this.placed ? 1 - Math.exp(-delta * 4) : 1;
      this.target.lerp(g.target, t);
      this.radius += (g.radius - this.radius) * t;
      if (this.target.distanceTo(g.target) < 0.005 && Math.abs(this.radius - g.radius) < 0.005) {
        this.goal = null; // devolve o controle ao usuário
      }
    }
    this.placed = true;
    const sinPhi = Math.sin(this.phi);
    camera.position.set(
      this.target.x + this.radius * sinPhi * Math.sin(this.theta),
      this.target.y + this.radius * Math.cos(this.phi),
      this.target.z + this.radius * sinPhi * Math.cos(this.theta),
    );
    camera.lookAt(this.target);
  }
}

type Label = { fluid: string; x: number; y: number; visible: boolean };

export function Bay3D({
  scene,
  fluids,
  selected,
  onSelect,
  onUnavailable,
}: {
  scene: EngineScene;
  /** Fluidos com ponto no mapa, com o rótulo do app. */
  fluids: { code: FluidCode; label: string }[];
  selected: FluidCode | null;
  onSelect: (code: FluidCode | null) => void;
  /** O aparelho não conseguiu desenhar o 3D: a tela volta para foto/planta. */
  onUnavailable: () => void;
}) {
  const points = useMemo(
    () =>
      fluids
        .map((f) => scene.fillPoints.find((p) => p.fluid === f.code))
        .filter((p): p is FillPoint => p != null),
    [scene, fluids],
  );
  const [orbit] = useState(() => new OrbitCamera(scene.camera));
  const [labels, setLabels] = useState<Label[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    orbit.focus(points.find((p) => p.fluid === selected));
  }, [orbit, selected, points]);

  // Gestos: um dedo gira (mesmos limites da web), pinça aproxima.
  const gestures = useMemo(
    () =>
      Gesture.Simultaneous(
        Gesture.Pan()
          .runOnJS(true)
          .maxPointers(1)
          .onBegin(() => orbit.beginGesture())
          .onUpdate((e) => orbit.rotate(e.translationX, e.translationY)),
        Gesture.Pinch()
          .runOnJS(true)
          .onBegin(() => orbit.beginGesture())
          .onUpdate((e) => orbit.zoom(e.scale)),
      ),
    [orbit],
  );

  const onLayout = (e: LayoutChangeEvent) =>
    setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });

  return (
    <View style={StyleSheet.absoluteFill} onLayout={onLayout}>
      <GlBoundary onError={onUnavailable}>
        <GestureDetector gesture={gestures}>
          <View style={StyleSheet.absoluteFill}>
            <Canvas
              camera={{ position: [...scene.camera.position], fov: 38, near: 0.05, far: 30 }}
              onCreated={({ gl }) => {
                gl.setClearColor(0x000000, 0);
              }}
            >
              <ambientLight intensity={0.55} color="#fff1dc" />
              <hemisphereLight args={["#fff1dc", "#1a1412", 0.8]} />
              <directionalLight position={[1.2, 2.6, 2]} intensity={2.2} color="#fff4e6" />
              <directionalLight position={[-1.6, 1.4, -0.6]} intensity={0.6} color="#c47a2c" />
              <pointLight position={[-0.5, 1.1, -0.5]} intensity={3} distance={3} color="#ffd29a" />
              <pointLight position={[0.5, 1.1, -0.5]} intensity={3} distance={3} color="#ffd29a" />

              {scene.parts.map((p) => (
                <Part key={p.id} part={p} />
              ))}
              {scene.hoses.map((h) => (
                <Hose key={h.id} points={h.points} radius={h.radius} />
              ))}
              {points.map((p) => (
                <FillPointMesh
                  key={p.fluid}
                  point={p}
                  active={selected === p.fluid}
                  dimmed={selected != null && selected !== p.fluid}
                />
              ))}
              <CameraRig orbit={orbit} />
              <LabelProjector points={points} size={size} onLabels={setLabels} />
            </Canvas>
          </View>
        </GestureDetector>
      </GlBoundary>

      {labels.map((l) => {
        if (!l.visible) return null;
        const f = fluids.find((x) => x.code === l.fluid);
        if (!f) return null;
        const active = selected === f.code;
        const dimmed = selected != null && !active;
        return (
          <Pressable
            key={l.fluid}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(active ? null : f.code)}
            style={[
              styles.label,
              { left: l.x, top: l.y, transform: [{ translateX: "-50%" }, { translateY: "-50%" }] },
              active && styles.labelActive,
              dimmed && { opacity: 0.5 },
            ]}
          >
            <FluidIcon code={f.code} size={14} color={active ? colors.accentForeground : colors.accent} />
            <Text style={[styles.labelText, active && { color: colors.accentForeground }]}>
              {f.label}
            </Text>
          </Pressable>
        );
      })}
      <View pointerEvents="none" style={styles.hint}>
        <MaterialCommunityIcons name="rotate-3d-variant" size={14} color={colors.foregroundMuted} />
        <Text style={styles.hintText}>Arraste para girar · pinça para aproximar</Text>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Câmera e rótulos
// ---------------------------------------------------------------------------

function CameraRig({ orbit }: { orbit: OrbitCamera }) {
  const camera = useThree((s) => s.camera);
  useFrame((_, delta) => orbit.apply(camera, delta));
  return null;
}

/** Projeta a âncora de cada ponto na tela; só atualiza o React quando mexe. */
function LabelProjector({
  points,
  size,
  onLabels,
}: {
  points: FillPoint[];
  size: { w: number; h: number };
  onLabels: (labels: Label[]) => void;
}) {
  const v = useMemo(() => new THREE.Vector3(), []);
  const last = useRef("");
  useFrame(({ camera }) => {
    if (!size.w) return;
    const labels = points.map((p) => {
      const [x, y, z] = anchorOf(p);
      v.set(x, y + LABEL_LIFT, z).project(camera);
      const px = ((v.x + 1) / 2) * size.w;
      const py = ((1 - v.y) / 2) * size.h;
      const visible = v.z <= 1 && px >= 0 && px <= size.w && py >= 0 && py <= size.h;
      // Perto da borda: empurra para dentro para o texto não cortar.
      return { fluid: p.fluid, x: clamp(px, 70, size.w - 70), y: Math.max(py, 18), visible };
    });
    const key = labels.map((l) => `${Math.round(l.x)},${Math.round(l.y)},${l.visible}`).join("|");
    if (key !== last.current) {
      last.current = key;
      onLabels(labels);
    }
  });
  return null;
}

// ---------------------------------------------------------------------------
// Peças (iguais às da web)
// ---------------------------------------------------------------------------

function Material({ part }: { part: ScenePart }) {
  return (
    <meshStandardMaterial
      color={part.color}
      metalness={part.metalness ?? 0.15}
      roughness={part.roughness ?? 0.7}
      emissive={part.emissive ?? "#000000"}
      emissiveIntensity={part.emissive ? 0.9 : 0}
    />
  );
}

function Rounded({ size, radiusScale }: { size: Vec3; radiusScale: number }) {
  const geometry = useMemo(
    () => new RoundedBoxGeometry(size[0], size[1], size[2], 3, Math.min(...size) * radiusScale),
    [size, radiusScale],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <primitive object={geometry} attach="geometry" />;
}

function Part({ part }: { part: ScenePart }) {
  const rotation = part.rotation ? ([...part.rotation] as [number, number, number]) : undefined;
  const position = [...part.position] as [number, number, number];
  if (part.shape === "cylinder") {
    const [r, h] = part.size;
    return (
      <mesh position={position} rotation={rotation}>
        <cylinderGeometry args={[r, r, h, 24]} />
        <Material part={part} />
      </mesh>
    );
  }
  return (
    <mesh position={position} rotation={rotation}>
      {part.shape === "rounded" ? (
        <Rounded size={part.size} radiusScale={0.3} />
      ) : (
        <boxGeometry args={[...part.size]} />
      )}
      <Material part={part} />
    </mesh>
  );
}

function Hose({ points, radius }: { points: Vec3[]; radius: number }) {
  const geometry = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    return new THREE.TubeGeometry(curve, 24, radius, 10, false);
  }, [points, radius]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial color="#121110" roughness={0.6} />
    </mesh>
  );
}

function FillPointMesh({
  point,
  active,
  dimmed,
}: {
  point: FillPoint;
  active: boolean;
  dimmed: boolean;
}) {
  const glow = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    if (!glow.current) return;
    glow.current.emissiveIntensity = active ? 0.55 + Math.sin(clock.elapsedTime * 4) * 0.35 : 0.25;
  });
  const anchor = anchorOf(point);
  return (
    <group>
      {point.kind === "tank" ? (
        <Tank point={point} glowRef={glow} />
      ) : (
        <Dipstick point={point} glowRef={glow} />
      )}
      {/* Haste até o rótulo. */}
      <mesh position={[anchor[0], anchor[1] + LABEL_LIFT / 2, anchor[2]]}>
        <cylinderGeometry args={[0.003, 0.003, LABEL_LIFT, 6]} />
        <meshBasicMaterial color={ACCENT} transparent opacity={dimmed ? 0.25 : 0.85} />
      </mesh>
    </group>
  );
}

function Tank({
  point,
  glowRef,
}: {
  point: Extract<FillPoint, { kind: "tank" }>;
  glowRef: React.RefObject<THREE.MeshStandardMaterial | null>;
}) {
  const [x, y, z] = point.position;
  const [w, h, d] = point.size;
  // Líquido entre MIN (25% da altura) e MAX (80%).
  const minY = h * 0.25;
  const maxY = h * 0.8;
  const liquidH = minY + (maxY - minY) * point.level;
  const capR = Math.min(w, d) * 0.32;
  return (
    <group position={[x, y, z]}>
      <mesh position={[0, h / 2, 0]}>
        <Rounded size={point.size} radiusScale={0.18} />
        <meshPhysicalMaterial
          color="#f3eee6"
          transparent
          opacity={0.38}
          roughness={0.25}
          clearcoat={0.6}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0, liquidH / 2 + 0.004, 0]}>
        <boxGeometry args={[w * 0.86, liquidH, d * 0.86]} />
        <meshStandardMaterial
          color={point.liquidColor}
          emissive={point.liquidColor}
          emissiveIntensity={0.25}
          roughness={0.3}
        />
      </mesh>
      {[minY, maxY].map((my) => (
        <mesh key={my} position={[0, my, d / 2 + 0.002]}>
          <boxGeometry args={[w * 0.5, 0.005, 0.002]} />
          <meshBasicMaterial color="#2a2522" />
        </mesh>
      ))}
      <mesh position={[0, h + 0.012, 0]}>
        <cylinderGeometry args={[capR * 0.8, capR * 0.8, 0.024, 24]} />
        <meshStandardMaterial color="#e8e2d8" roughness={0.4} />
      </mesh>
      <mesh position={[0, h + 0.035, 0]}>
        <cylinderGeometry args={[capR, capR, 0.03, 28]} />
        <meshStandardMaterial
          ref={glowRef}
          color={point.capColor}
          emissive={ACCENT}
          emissiveIntensity={0.25}
          roughness={0.45}
        />
      </mesh>
    </group>
  );
}

function Dipstick({
  point,
  glowRef,
}: {
  point: Extract<FillPoint, { kind: "dipstick" }>;
  glowRef: React.RefObject<THREE.MeshStandardMaterial | null>;
}) {
  const [x, y, z] = point.position;
  return (
    <group position={[x, y, z]}>
      <mesh rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.035, 0.011, 12, 28]} />
        <meshStandardMaterial
          ref={glowRef}
          color={point.color}
          emissive={ACCENT}
          emissiveIntensity={0.25}
          roughness={0.4}
        />
      </mesh>
      <mesh position={[0, -0.14, -0.02]} rotation={[0.15, 0, 0]}>
        <cylinderGeometry args={[0.008, 0.008, 0.24, 10]} />
        <meshStandardMaterial color={point.color} roughness={0.5} />
      </mesh>
    </group>
  );
}

/** Se o GL falhar no aparelho, avisa a tela (que mostra foto/planta). */
class GlBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const styles = StyleSheet.create({
  label: {
    position: "absolute",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(196,122,44,0.7)",
    backgroundColor: "rgba(11,10,9,0.95)",
  },
  labelActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  labelText: { color: colors.foregroundStrong, fontSize: 12, fontWeight: "700" },
  hint: {
    position: "absolute",
    bottom: 8,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "rgba(11,10,9,0.75)",
  },
  hintText: { color: colors.foregroundMuted, fontSize: 11 },
});
