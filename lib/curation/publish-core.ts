import { engineDefFromCuration, upsertEngineCatalog } from "@/lib/catalog/engine-catalog";
import { relinkAllVehicles } from "@/lib/catalog/relink";
import { markCurationPublished, saveCurationDraft } from "@/lib/db/queries/curations";
import type { CurationFile } from "@/lib/domain/curation";

/**
 * Publica um arquivo de curadoria: rascunho → catálogo (motor, fluidos,
 * layout, pontos, modelos) → publicado → revincula os carros da fila.
 * Sem checagem de permissão: quem chama confere (curador ou job interno).
 */
export async function publishCurationCore(
  c: CurationFile,
  publishedBy: string,
  opts: { auto?: boolean } = {},
) {
  const def = engineDefFromCuration(c, opts);
  await saveCurationDraft(c, publishedBy);
  await upsertEngineCatalog(def);
  await markCurationPublished(c, publishedBy);
  return relinkAllVehicles();
}
