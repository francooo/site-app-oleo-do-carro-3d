/**
 * Cliente da API do site (/api/v1). A sessão é um token guardado no
 * SecureStore e enviado em Authorization — o mesmo usuário e os mesmos dados
 * da versão web. Tipos espelham lib/api/views.ts do site.
 */
import * as SecureStore from "expo-secure-store";

const TOKEN_KEY = "fluidofacil_session";

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "https://fluidofacil.vercel.app").replace(
  /\/$/,
  "",
);

let token: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setUnauthorizedHandler(fn: (() => void) | null) {
  onUnauthorized = fn;
}

export async function loadToken() {
  try {
    token = await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    token = null;
  }
  return token;
}

export async function saveToken(next: string | null) {
  token = next;
  try {
    if (next) await SecureStore.setItemAsync(TOKEN_KEY, next);
    else await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {
    /* sem SecureStore (web): a sessão vale só enquanto o app está aberto */
  }
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public body?: unknown,
  ) {
    super(message);
  }
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  // Login: um 401 ali é "senha errada", não "sessão expirada".
  { session = true }: { session?: boolean } = {},
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Sem conexão. Confira a internet e tente de novo.");
  }
  const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (res.status === 401 && session) {
    onUnauthorized?.();
    throw new ApiError(401, "Sessão expirada. Entre de novo.");
  }
  if (!res.ok && res.status !== 429 && res.status !== 422 && res.status !== 401) {
    throw new ApiError(res.status, (data?.message as string) ?? "Algo deu errado. Tente de novo.", data);
  }
  if (!res.ok) {
    throw new ApiError(res.status, (data?.message as string) ?? "Não foi possível continuar.", data);
  }
  return data as T;
}

// ---------------------------------------------------------------------------
// Tipos (espelham a resposta do servidor)
// ---------------------------------------------------------------------------

export type FluidStatus = "em_dia" | "verificar" | "atencao" | "nao_informado";
export type FluidCode = "oil" | "brake" | "coolant" | "washer";

export type StatusEntry = {
  code: FluidCode;
  status: FluidStatus;
  label: string;
  reason: string | null;
  lastCheckAt: string | null;
};

export type FuelType = "flex" | "gasoline" | "ethanol" | "diesel" | "hybrid" | "electric";

export type VehicleSummary = {
  id: string;
  plate: string | null;
  title: string;
  engineLabel: string;
  make: string;
  model: string;
  year: number;
  version: string | null;
  engineDisplacement: string | null;
  fuel: FuelType | null;
  fuelLabel: string | null;
  hasAirConditioning: boolean | null;
  currentKm: number | null;
  confirmed: boolean;
  /** "versão e motorização" — o que falta para os dados técnicos. */
  missing: string | null;
  image: { src: string; width: number; height: number } | null;
  hasCatalog: boolean;
  summary: { status: FluidStatus; label: string };
  statuses: StatusEntry[];
};

export type Hotspot = { code: FluidCode; x: number; y: number };

export type BayMap =
  | { kind: "photo"; photo: { url: string; width: number; height: number }; hotspots: Hotspot[] }
  | {
      kind: "plan";
      plan: {
        title: string;
        engine: { left: number; top: number; width: number; height: number };
        parts: { item: string; label: string; left: number; top: number }[];
      };
      hotspots: Hotspot[];
    };

export type TutorialStep = {
  title: string;
  detail?: string;
  alert?: { icon: "hot" | "level" | "warning" | "pro"; text: string };
  image: string;
};

export type FluidDetail = {
  code: FluidCode;
  label: string;
  description: string;
  status: StatusEntry;
  curated: boolean;
  specification: string | null;
  capacity: { value: string; note?: string } | null;
  changeInterval: string | null;
  sourceNotes: string | null;
  source: { name: string; reference: string | null; verifiedAt: string | null } | null;
  content: {
    howToCheck: string;
    tutorialTitle: { lead: string; highlight: string };
    steps: TutorialStep[];
    changeInfo: string;
    safety: string[];
    image: string;
  };
};

export type Vec3 = readonly [number, number, number];

export type ScenePart = {
  id: string;
  shape: "box" | "rounded" | "cylinder";
  position: Vec3;
  /** box/rounded: largura, altura, profundidade. cylinder: raio, altura, raio. */
  size: Vec3;
  rotation?: Vec3;
  color: string;
  metalness?: number;
  roughness?: number;
  emissive?: string;
};

export type FillPoint =
  | {
      fluid: string;
      kind: "tank";
      position: Vec3;
      size: Vec3;
      capColor: string;
      liquidColor: string;
      level: number;
    }
  | { fluid: string; kind: "dipstick"; position: Vec3; color: string };

/** Cena 3D do cofre (lib/domain/engine-scene.ts do site). */
export type EngineScene = {
  layoutCode: string;
  caption: string;
  camera: { position: Vec3; target: Vec3 };
  parts: ScenePart[];
  hoses: { id: string; points: Vec3[]; radius: number }[];
  fillPoints: FillPoint[];
};

export type VehicleDetail = {
  vehicle: VehicleSummary;
  source: string | null;
  /** Há ficha técnica (mesmo sem mapa): muda o aviso do mapa vazio. */
  hasSheet: boolean;
  /** Sem ficha: "building" = os dados estão sendo montados a partir do manual. */
  autoCuration?: "building" | "failed" | null;
  map: BayMap | null;
  scene: EngineScene | null;
  fluids: FluidDetail[];
};

export type Home = {
  firstName: string | null;
  vehicle: VehicleSummary | null;
  dashboard: { code: FluidCode; label: string; status: FluidStatus; statusLabel: string }[];
  /** Sem confirmação, os cards não abrem o fluido (como no site). */
  dashboardLinks: boolean;
  learn: { title: string; image: string }[];
};

export type VehicleFormOptions = {
  makes: string[];
  years: number[];
  engineDisplacements: string[];
  fuels: { value: FuelType; label: string }[];
};

/** Campos do formulário do carro (mesmos nomes do formulário do site). */
export type VehicleFormInput = {
  make: string;
  model: string;
  year: string;
  version: string;
  engineDisplacement: string;
  fuel: string;
  hasAirConditioning: "sim" | "nao" | "";
  currentKm: string;
  plate: string;
};

export type FipeVersion = { code: string; name: string; fuel: string | null; score: number };

export type PlateLookup =
  | {
      status: "found";
      lookupId: string;
      plate: string;
      title: string | null;
      vehicle: { make: string; model: string; modelYear: number | null; fipeVersions: FipeVersion[] } | null;
      versionChoice: { chosen: FipeVersion | null; ambiguous: boolean; options: FipeVersion[] } | null;
      /** Ficha "É este carro?" já montada pelo servidor, como na web. */
      spec: {
        make: string;
        model: string;
        year: number;
        version: string | null;
        engineDisplacement: string | null;
        fuelLabel: string | null;
        image: { src: string; width: number; height: number } | null;
      } | null;
    }
  | { status: "invalid" | "not_found" | "unavailable" | "limit" | "not_configured"; plate: string };

export type CheckResult = "ok" | "baixo_completei" | "baixo_nao_completei";

// ---------------------------------------------------------------------------
// Chamadas
// ---------------------------------------------------------------------------

export const api = {
  exchangeCode: (code: string) => request<{ token: string }>("POST", "/api/v1/auth/exchange", { code }),
  login: (email: string, password: string) =>
    request<{ token: string }>("POST", "/api/v1/auth/login", { email, password }, { session: false }),
  logout: () => request<{ ok: true }>("POST", "/api/v1/auth/logout"),
  me: () =>
    request<{ user: { name: string | null; email: string | null; image: string | null } | null }>(
      "GET",
      "/api/v1/me",
    ),
  home: () => request<Home>("GET", "/api/v1/home"),
  vehicles: () =>
    request<{ selectedId: string | null; vehicles: VehicleSummary[] }>("GET", "/api/v1/vehicles"),
  selectVehicle: (id: string) =>
    request<{ confirmed: boolean }>("POST", `/api/v1/vehicles/${id}/select`),
  vehicleForm: () => request<VehicleFormOptions>("GET", "/api/v1/vehicle-form"),
  createManualVehicle: (input: VehicleFormInput) =>
    request<{ vehicleId: string }>("POST", "/api/v1/vehicles/manual", input),
  updateVehicle: (id: string, input: VehicleFormInput) =>
    request<{ ok: true }>("PATCH", `/api/v1/vehicles/${id}`, input),
  confirmVehicleData: (id: string) =>
    request<{ ok: true }>("POST", `/api/v1/vehicles/${id}/confirm`),
  vehicle: (id: string) => request<VehicleDetail>("GET", `/api/v1/vehicles/${id}`),
  lookupPlate: async (plate: string): Promise<PlateLookup> => {
    try {
      return await request<PlateLookup>("POST", "/api/v1/plate-lookup", { plate });
    } catch (e) {
      // 422 (placa inválida) e 429 (limite do dia) vêm com o motivo no corpo.
      if (e instanceof ApiError && (e.status === 422 || e.status === 429) && e.body) {
        return e.body as PlateLookup;
      }
      throw e;
    }
  },
  confirmVehicle: (input: {
    lookupId: string;
    fipeCode?: string | null;
    currentKm?: string;
    hasAirConditioning?: "sim" | "nao" | null;
  }) => request<{ vehicleId: string }>("POST", "/api/v1/vehicles", input),
  registerCheck: (vehicleId: string, input: { fluid: FluidCode; result: CheckResult; km?: string }) =>
    request<{ ok: true }>("POST", `/api/v1/vehicles/${vehicleId}/checks`, input),
};
