import type { VehicleTier } from '@/types';

export interface VehicleCapacitySpec {
  tier: VehicleTier;
  label: string;
  maxPax: number;
  maxBags: number;
  maxChildSeats: number;
}

export const MAX_TOTAL_CHILD_SEATS = 6;

export const VEHICLE_CAPACITIES: Record<VehicleTier, VehicleCapacitySpec> = {
  SEDAN: {
    tier: 'SEDAN',
    label: 'Berline Sedan',
    maxPax: 3,
    maxBags: 3,
    maxChildSeats: 2,
  },
  BUSINESS_SEDAN: {
    tier: 'BUSINESS_SEDAN',
    label: 'Business Sedan (Mercedes E-Class)',
    maxPax: 3,
    maxBags: 3,
    maxChildSeats: 2,
  },
  ECONOMY_VAN: {
    tier: 'ECONOMY_VAN',
    label: 'Economy Van',
    maxPax: 8,
    maxBags: 8,
    maxChildSeats: 6,
  },
  BUSINESS_VAN: {
    tier: 'BUSINESS_VAN',
    label: 'VIP Business Van',
    maxPax: 7,
    maxBags: 7,
    maxChildSeats: 5,
  },
  MINIBUS: {
    tier: 'MINIBUS',
    label: 'Executive Minibus',
    maxPax: 16,
    maxBags: 16,
    maxChildSeats: 6,
  },
};

export interface CapacityInput {
  passengers: number;
  luggageCount: number;
  babySeats: number;
  boosterSeats: number;
}

export function getCapacityIssue(tier: VehicleTier, input: CapacityInput): string | null {
  const spec = VEHICLE_CAPACITIES[tier] || VEHICLE_CAPACITIES.SEDAN;
  const totalSeats = Math.max(0, input.babySeats) + Math.max(0, input.boosterSeats);

  if (input.passengers > spec.maxPax) {
    return `${spec.label} fits up to ${spec.maxPax} passengers (${input.passengers} selected).`;
  }
  if (totalSeats > spec.maxChildSeats) {
    return `${spec.label} accepts up to ${spec.maxChildSeats} child/booster seats (${totalSeats} selected).`;
  }
  if (input.luggageCount > spec.maxBags) {
    return `${spec.label} fits up to ${spec.maxBags} suitcases (${input.luggageCount} selected).`;
  }
  return null;
}

export function resolveVehicleForRequirements(
  currentTier: VehicleTier,
  input: CapacityInput
): {
  fits: boolean;
  recommendedTier: VehicleTier;
  switched: boolean;
  notice: string | null;
} {
  const currentIssue = getCapacityIssue(currentTier, input);
  if (!currentIssue) {
    return {
      fits: true,
      recommendedTier: currentTier,
      switched: false,
      notice: null,
    };
  }

  const upgradeOrder: VehicleTier[] = ['ECONOMY_VAN', 'MINIBUS'];

  const matchingTier = upgradeOrder.find((candidate) => getCapacityIssue(candidate, input) === null);

  if (matchingTier) {
    const targetSpec = VEHICLE_CAPACITIES[matchingTier];
    return {
      fits: true,
      recommendedTier: matchingTier,
      switched: matchingTier !== currentTier,
      notice: `Automatically switched to ${targetSpec.label}: ${currentIssue}`,
    };
  }

  return {
    fits: false,
    recommendedTier: currentTier,
    switched: false,
    notice: currentIssue,
  };
}
