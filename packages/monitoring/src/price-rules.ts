export type AlertCandidate =
  | { type: 'price_decrease'; price: number }
  | { type: 'target_reached'; price: number };

export type RuleEvaluationInput = {
  currentPrice: number | null;
  previousPrice: number | null;
  targetPrice: number | null;
  notifyOnDecrease: boolean;
  notifyOnTargetReached: boolean;
  targetReached: boolean;
};

export function evaluatePriceRules(input: RuleEvaluationInput): AlertCandidate[] {
  if (input.currentPrice === null) return [];

  const alerts: AlertCandidate[] = [];
  if (input.notifyOnDecrease && input.previousPrice !== null && input.currentPrice < input.previousPrice) {
    alerts.push({ type: 'price_decrease', price: input.currentPrice });
  }
  if (input.notifyOnTargetReached && input.targetPrice !== null && !input.targetReached && input.currentPrice <= input.targetPrice) {
    alerts.push({ type: 'target_reached', price: input.currentPrice });
  }
  return alerts;
}

export function isTargetReached(currentPrice: number | null, targetPrice: number | null): boolean {
  return currentPrice !== null && targetPrice !== null && currentPrice <= targetPrice;
}

export function calculateNextCheck(now: Date, intervalMinutes: number): Date {
  if (!Number.isInteger(intervalMinutes) || intervalMinutes < 60 || intervalMinutes > 10080) {
    throw new Error('interval must be between 60 minutes and 7 days');
  }
  return new Date(now.getTime() + intervalMinutes * 60_000);
}
