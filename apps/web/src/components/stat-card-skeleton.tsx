import { LayerCard } from "@nocoo/basalt/components/layer-card";
import { Skeleton } from "@nocoo/basalt/components/skeleton";

/**
 * Loading skeleton for a stat cell (label + big value + optional helper).
 */
export function StatCardSkeleton() {
	return (
		<LayerCard className="space-y-2">
			<Skeleton width={80} height={12} />
			<Skeleton width={64} height={28} />
			<Skeleton width={56} height={12} />
		</LayerCard>
	);
}
