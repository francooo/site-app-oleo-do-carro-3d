import { Image } from "expo-image";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from "react-native";
import Svg, { Circle, G, Rect, Text as SvgText } from "react-native-svg";

import type { BayMap, FluidCode, FluidDetail } from "@/lib/api";
import { colors } from "@/theme";

import { FluidIcon } from "./ui";

// Mapa do cofre: foto curada (Uno) ou planta 2D gerada da ficha de posições
// (mesmo desenho da versão web, components/fluids/engine-bay-plan.tsx). Os
// pontos ficam em % da caixa; tocar num ponto seleciona o fluido.

const PLAN_H = 70; // caixa 100 × 70 (proporção 10:7, como no site)
const y = (topPct: number) => (topPct * PLAN_H) / 100;

const PART_SHAPE: Record<string, { w: number; h: number; label?: string }> = {
  battery: { w: 12, h: 8, label: "Bateria" },
  air_filter: { w: 13, h: 9, label: "Filtro de ar" },
  fuse_box: { w: 10, h: 7, label: "Fusíveis" },
  battery_remote_terminal: { w: 3.5, h: 3 },
};

export function BayMapView({
  map,
  fluids,
  selected,
  onSelect,
}: {
  map: BayMap;
  fluids: FluidDetail[];
  selected: FluidCode | null;
  onSelect: (code: FluidCode | null) => void;
}) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const aspect = map.kind === "photo" ? map.photo.width / map.photo.height : 10 / 7;
  const onLayout = (e: LayoutChangeEvent) =>
    setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });

  return (
    <View style={[styles.frame, { aspectRatio: aspect }]} onLayout={onLayout}>
      {map.kind === "photo" ? (
        <Image
          source={{ uri: map.photo.url }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          accessibilityLabel="Foto do cofre do motor com o capô aberto"
        />
      ) : (
        <Plan plan={map.plan} />
      )}
      {box.w > 0
        ? map.hotspots.map((h) => {
            const f = fluids.find((x) => x.code === h.code);
            if (!f) return null;
            const active = selected === h.code;
            const size = 40;
            return (
              <Pressable
                key={h.code}
                accessibilityRole="button"
                accessibilityLabel={f.label}
                accessibilityState={{ selected: active }}
                onPress={() => onSelect(active ? null : h.code)}
                hitSlop={8}
                style={[
                  styles.pin,
                  {
                    width: size,
                    height: size,
                    left: (h.x / 100) * box.w - size / 2,
                    top: (h.y / 100) * box.h - size / 2,
                    transform: [{ scale: active ? 1.18 : 1 }],
                    backgroundColor: active ? colors.accent : colors.surfaceLowest,
                  },
                ]}
              >
                <FluidIcon code={h.code} size={20} color={active ? colors.accentForeground : colors.accent} />
              </Pressable>
            );
          })
        : null}
    </View>
  );
}

function Plan({ plan }: { plan: Extract<BayMap, { kind: "plan" }>["plan"] }) {
  const e = plan.engine;
  return (
    <Svg viewBox={`0 0 100 ${PLAN_H}`} style={StyleSheet.absoluteFill}>
      <Rect x="3" y="3" width="94" height="64" rx="5" fill="#1a1715" stroke="#7a5a3a" strokeWidth="0.4" />
      <Rect x="3" y="3" width="94" height="6.5" rx="3" fill="#221e1b" />
      <Rect x="3" y="60.5" width="94" height="6.5" rx="3" fill="#221e1b" />
      <SvgText x="50" y="7.4" textAnchor="middle" fill="#a59c92" fontSize="2.6">
        PAINEL · PARA-BRISA
      </SvgText>
      <SvgText x="50" y="65" textAnchor="middle" fill="#a59c92" fontSize="2.6">
        FRENTE · PARA-CHOQUE
      </SvgText>
      <SvgText x="5.6" y="35" textAnchor="middle" fill="#7d746b" fontSize="2.3" rotation="-90" origin="5.6, 35">
        PASSAGEIRO
      </SvgText>
      <SvgText x="94.4" y="35" textAnchor="middle" fill="#7d746b" fontSize="2.3" rotation="90" origin="94.4, 35">
        MOTORISTA
      </SvgText>
      <G>
        <Rect
          x={e.left - e.width / 2}
          y={y(e.top) - y(e.height) / 2}
          width={e.width}
          height={y(e.height)}
          rx="3"
          fill="#2a2623"
          stroke="#4a4643"
          strokeWidth="0.4"
        />
        <SvgText x={e.left - e.width / 2 + 2} y={y(e.top) - y(e.height) / 2 - 1.2} fill="#7d746b" fontSize="2.3">
          MOTOR
        </SvgText>
      </G>
      {plan.parts.map((p) => {
        const cy = y(p.top);
        if (p.item === "oil_cap") {
          return <Circle key={p.item} cx={p.left} cy={cy} r="1.8" fill="#d9a21b" stroke="#11100f" strokeWidth="0.4" />;
        }
        const s = PART_SHAPE[p.item];
        if (!s) return null;
        return (
          <G key={p.item}>
            <Rect
              x={p.left - s.w / 2}
              y={cy - s.h / 2}
              width={s.w}
              height={s.h}
              rx="1.4"
              fill={p.item === "battery_remote_terminal" ? "#7a2a22" : "#242120"}
              stroke="#4a4643"
              strokeWidth="0.35"
            />
            {s.label ? (
              <SvgText x={p.left} y={cy + 0.9} textAnchor="middle" fill="#a59c92" fontSize="2.3">
                {s.label}
              </SvgText>
            ) : null}
          </G>
        );
      })}
    </Svg>
  );
}

export function MapCaption({ kind }: { kind: BayMap["kind"] }) {
  return (
    <Text style={{ color: colors.foregroundMuted, fontSize: 12 }}>
      {kind === "plan"
        ? "Planta ilustrativa do cofre visto de frente, com o capô aberto — posições conforme a figura do manual."
        : "Foto do cofre com o capô aberto. Toque num ponto para ver o fluido."}
    </Text>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: "100%",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
    backgroundColor: colors.background,
  },
  pin: {
    position: "absolute",
    borderRadius: 999,
    borderWidth: 2,
    borderColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: colors.accent,
    shadowOpacity: 0.6,
    shadowRadius: 8,
    elevation: 6,
  },
});
