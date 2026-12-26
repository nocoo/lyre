/**
 * Shared badge color system.
 *
 * - Status badges use fixed semantic colors via Badge variants.
 * - Tag badges use hash-based color assignment from a stable palette
 *   using the "soft" pattern: `bg-{color}-500/15 text-{color}-600`.
 */

import { hashString } from "@/lib/utils";

// Re-export so existing consumers (`badge-colors.test.ts`, etc.) keep working.
export { hashString } from "@/lib/utils";

// ── Soft color palette for tags ──

export interface TagColor {
	/** Background class (Basalt semantic tag surface) */
	bg: string;
	/** Text class (Basalt semantic tag foreground) */
	text: string;
	/** Dot indicator fill class */
	dot: string;
}

/**
 * Palette for tags backed by Basalt's semantic `--basalt-tag-*` tokens.
 */
const TAG_PALETTE: TagColor[] = [
	{
		bg: "bg-basalt-tag-blue",
		text: "text-basalt-tag-blue-foreground",
		dot: "bg-basalt-tag-blue-foreground",
	},
	{
		bg: "bg-basalt-tag-violet",
		text: "text-basalt-tag-violet-foreground",
		dot: "bg-basalt-tag-violet-foreground",
	},
	{
		bg: "bg-basalt-tag-teal",
		text: "text-basalt-tag-teal-foreground",
		dot: "bg-basalt-tag-teal-foreground",
	},
	{
		bg: "bg-basalt-tag-amber",
		text: "text-basalt-tag-amber-foreground",
		dot: "bg-basalt-tag-amber-foreground",
	},
	{
		bg: "bg-basalt-tag-rose",
		text: "text-basalt-tag-rose-foreground",
		dot: "bg-basalt-tag-rose-foreground",
	},
	{
		bg: "bg-basalt-tag-slate",
		text: "text-basalt-tag-slate-foreground",
		dot: "bg-basalt-tag-slate-foreground",
	},
	{
		bg: "bg-basalt-tag-success",
		text: "text-basalt-tag-success-foreground",
		dot: "bg-basalt-tag-success-foreground",
	},
	{
		bg: "bg-basalt-tag-info",
		text: "text-basalt-tag-info-foreground",
		dot: "bg-basalt-tag-info-foreground",
	},
	{
		bg: "bg-basalt-tag-warning",
		text: "text-basalt-tag-warning-foreground",
		dot: "bg-basalt-tag-warning-foreground",
	},
	{
		bg: "bg-basalt-tag-danger",
		text: "text-basalt-tag-danger-foreground",
		dot: "bg-basalt-tag-danger-foreground",
	},
];

/** Get a stable color from the palette for a given tag name. */
export function getTagColor(name: string): TagColor {
	return TAG_PALETTE[hashString(name) % TAG_PALETTE.length] ?? TAG_PALETTE[0];
}
