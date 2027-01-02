import { LayerCard } from "@nocoo/basalt/components/layer-card";
import { Skeleton } from "@nocoo/basalt/components/skeleton";

interface ChartCardSkeletonProps {
	/** Pixel width for the title placeholder (default 128). */
	titleWidth?: number;
	/** Pixel height for the chart body placeholder. */
	chartHeight: number;
}

/**
 * Loading skeleton for a chart card (icon + title header + chart body).
 */
export function ChartCardSkeleton({ titleWidth = 128, chartHeight }: ChartCardSkeletonProps) {
	return (
		<LayerCard className="h-full min-w-0">
			<div className="mb-4 flex items-center gap-2">
				<Skeleton width={16} height={16} className="shrink-0" />
				<Skeleton width={titleWidth} height={12} className="max-w-full" />
			</div>
			<Skeleton variant="block" height={chartHeight} />
		</LayerCard>
	);
}
