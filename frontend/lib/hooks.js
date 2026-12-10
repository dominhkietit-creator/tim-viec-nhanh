import { useStore } from "@/lib/store";

export const useSession = () => useStore((s) => s.session);
export const useReady = () => useStore((s) => s.ready);
export const useMySub = () => useStore((s) => (s.session ? s.subscriptions[s.session.id] : undefined));
export const useMyPlan = () =>
  useStore((s) => {
    const sub = s.session ? s.subscriptions[s.session.id] : undefined;
    return sub ? s.plans.find((p) => p.code === sub.planCode) : undefined;
  });
export const useMyProfile = () => useStore((s) => (s.session ? s.profiles[s.session.id] : undefined));
export const useIsPro = () => {
  const plan = useMyPlan();
  return !!plan && plan.code !== "FREE_CANDIDATE" && plan.targetRole === "CANDIDATE";
};
export const useMyCompany = () => useStore((s) => (s.session?.companyId ? s.companies.find((c) => c.id === s.session.companyId) : undefined));
