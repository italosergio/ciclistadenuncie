import { ref, get, set, update } from "firebase/database";
import { db } from "./firebase";

// Milestones fixos: a cada 10 denúncias a partir de 3
export const MILESTONES = [
  { count: 3, tipo: "mensagem", label: "Mensagem de Parabéns" },
  { count: 10, tipo: "pdf", label: "PDF Especial" },
  { count: 20, tipo: "livro", label: "Livro" },
  { count: 30, tipo: "premio", label: "Prêmio" },
  { count: 40, tipo: "premio", label: "Prêmio" },
  { count: 50, tipo: "premio", label: "Prêmio" },
  { count: 60, tipo: "premio", label: "Prêmio" },
  { count: 70, tipo: "premio", label: "Prêmio" },
  { count: 80, tipo: "premio", label: "Prêmio" },
  { count: 90, tipo: "premio", label: "Prêmio" },
  { count: 100, tipo: "teto", label: "Prêmio Máximo 🏆" },
] as const;

export interface MilestoneInfo {
  count: number;
  tipo: string;
  label: string;
}

export interface UserPremiacao {
  milestonesAlcancados: Record<number, boolean>;
  ultimaVerificacao: string;
}

/**
 * Conta o total de denúncias de um usuário pelo userId.
 */
export async function contarDenunciasUsuario(userId: string): Promise<number> {
  const denunciasRef = ref(db, "denuncias");
  const snapshot = await get(denunciasRef);
  if (!snapshot.exists()) return 0;

  const denuncias = snapshot.val();
  let count = 0;
  for (const denuncia of Object.values(denuncias) as any[]) {
    if (denuncia.userId === userId) {
      count++;
    }
  }
  return count;
}

/**
 * Busca os milestones já alcançados por um usuário.
 */
export async function getMilestonesAlcancados(userId: string): Promise<Record<number, boolean>> {
  const premiacaoRef = ref(db, `usuarios/${userId}/premiacao`);
  const snapshot = await get(premiacaoRef);
  if (!snapshot.exists()) return {};
  const data = snapshot.val() as UserPremiacao;
  return data.milestonesAlcancados || {};
}

/**
 * Marca um milestone como alcançado para o usuário.
 */
export async function marcarMilestoneAlcancado(userId: string, count: number): Promise<void> {
  const premiacaoRef = ref(db, `usuarios/${userId}/premiacao`);
  const snapshot = await get(premiacaoRef);

  if (snapshot.exists()) {
    const data = snapshot.val() as UserPremiacao;
    await update(premiacaoRef, {
      milestonesAlcancados: {
        ...(data.milestonesAlcancados || {}),
        [count]: true,
      },
      ultimaVerificacao: new Date().toISOString(),
    });
  } else {
    await set(premiacaoRef, {
      milestonesAlcancados: { [count]: true },
      ultimaVerificacao: new Date().toISOString(),
    });
  }
}

/**
 * Verifica quais novos milestones o usuário atingiu desde a última verificação.
 * Retorna uma lista de milestones recém-alcançados.
 */
export async function verificarNovosMilestones(userId: string): Promise<MilestoneInfo[]> {
  if (!userId) return [];

  const totalDenuncias = await contarDenunciasUsuario(userId);
  const alcançados = await getMilestonesAlcancados(userId);

  const novos: MilestoneInfo[] = [];

  for (const milestone of MILESTONES) {
    if (totalDenuncias >= milestone.count && !alcançados[milestone.count]) {
      novos.push(milestone);
      await marcarMilestoneAlcancado(userId, milestone.count);
    }
  }

  return novos;
}

/**
 * Retorna o próximo milestone que o usuário ainda não alcançou.
 */
export async function proximoMilestone(userId: string): Promise<MilestoneInfo | null> {
  const totalDenuncias = await contarDenunciasUsuario(userId);
  const alcançados = await getMilestonesAlcancados(userId);

  for (const milestone of MILESTONES) {
    if (!alcançados[milestone.count] && totalDenuncias < milestone.count) {
      return milestone;
    }
  }

  return null;
}

/**
 * Retorna todos os milestones com status (alcancado ou não) para um usuário.
 */
export async function getStatusMilestones(userId: string): Promise<Array<MilestoneInfo & { alcancado: boolean }>> {
  const totalDenuncias = await contarDenunciasUsuario(userId);
  const alcançados = await getMilestonesAlcancados(userId);

  return MILESTONES.map((m) => ({
    ...m,
    alcancado: alcançados[m.count] || totalDenuncias >= m.count,
  }));
}
