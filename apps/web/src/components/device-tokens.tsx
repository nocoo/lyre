import { Badge, Button, Input, Label } from "@nocoo/basalt";
import { ClipboardText } from "@nocoo/basalt/components/clipboard-text";
import { Empty } from "@nocoo/basalt/components/empty";
import { LayerCard } from "@nocoo/basalt/components/layer-card";
import { Skeleton } from "@nocoo/basalt/components/skeleton";
import { Key, Loader2, Plus, Smartphone, Trash2 } from "@nocoo/basalt/icons";
import { useCallback, useEffect, useState } from "react";

interface TokenListItem {
	id: string;
	name: string;
	lastUsedAt: number | null;
	createdAt: number;
}

interface NewToken {
	id: string;
	name: string;
	token: string;
	createdAt: number;
}

function formatRelativeTime(ms: number): string {
	const diff = Date.now() - ms;
	const seconds = Math.floor(diff / 1000);
	if (seconds < 60) return "just now";
	const minutes = Math.floor(seconds / 60);
	if (minutes < 60) return `${minutes}m ago`;
	const hours = Math.floor(minutes / 60);
	if (hours < 24) return `${hours}h ago`;
	const days = Math.floor(hours / 24);
	if (days < 30) return `${days}d ago`;
	return new Date(ms).toLocaleDateString();
}

export function DeviceTokensSection() {
	const [tokens, setTokens] = useState<TokenListItem[]>([]);
	const [loading, setLoading] = useState(true);
	const [creating, setCreating] = useState(false);
	const [newTokenName, setNewTokenName] = useState("");
	const [showCreate, setShowCreate] = useState(false);
	const [newlyCreated, setNewlyCreated] = useState<NewToken | null>(null);
	const [deletingId, setDeletingId] = useState<string | null>(null);

	const fetchTokens = useCallback(async () => {
		try {
			const res = await fetch("/api/settings/tokens");
			if (res.ok) {
				const data = (await res.json()) as { items: TokenListItem[] };
				setTokens(data.items);
			}
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		fetchTokens();
	}, [fetchTokens]);

	const handleCreate = useCallback(async () => {
		const name = newTokenName.trim();
		if (!name) return;

		setCreating(true);
		try {
			const res = await fetch("/api/settings/tokens", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ name }),
			});
			if (res.ok) {
				const data = (await res.json()) as NewToken;
				setNewlyCreated(data);
				setNewTokenName("");
				setShowCreate(false);
				await fetchTokens();
			}
		} finally {
			setCreating(false);
		}
	}, [newTokenName, fetchTokens]);

	const handleDismissNewToken = useCallback(() => {
		setNewlyCreated(null);
	}, []);

	const handleDelete = useCallback(
		async (id: string) => {
			setDeletingId(id);
			try {
				const res = await fetch(`/api/settings/tokens/${id}`, {
					method: "DELETE",
				});
				if (res.ok) {
					await fetchTokens();
					// If the deleted token was the newly created one, dismiss the banner
					if (newlyCreated?.id === id) {
						setNewlyCreated(null);
					}
				}
			} finally {
				setDeletingId(null);
			}
		},
		[fetchTokens, newlyCreated],
	);

	if (loading) {
		return (
			<LayerCard>
				<div className="mb-4 flex flex-wrap items-center justify-between gap-3">
					<div className="flex min-w-0 flex-1 items-center gap-3">
						<Skeleton variant="block" width={36} height={36} className="shrink-0" />
						<div className="min-w-0 flex-1 space-y-2">
							<Skeleton width={128} height={16} className="max-w-full" />
							<Skeleton width={256} height={12} className="max-w-full" />
						</div>
					</div>
					<Skeleton variant="block" width={112} height={32} />
				</div>
				<div className="space-y-2">
					{Array.from({ length: 3 }, (_, i) => `token-${i}`).map((key) => (
						<div
							key={key}
							className="flex items-center justify-between gap-2 rounded-basalt-md border border-basalt-border px-3 py-3"
						>
							<div className="min-w-0 flex-1 space-y-2">
								<Skeleton width={160} height={16} className="max-w-full" />
								<Skeleton width={128} height={12} className="max-w-full" />
							</div>
							<Skeleton variant="block" width={32} height={32} className="shrink-0" />
						</div>
					))}
				</div>
			</LayerCard>
		);
	}

	return (
		<LayerCard>
			<div className="mb-4 flex flex-wrap items-center justify-between gap-3">
				<div className="flex min-w-0 items-center gap-3">
					<div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-basalt-md bg-basalt-secondary">
						<Key className="h-4 w-4 text-basalt-muted-foreground" strokeWidth={1.5} />
					</div>
					<div className="min-w-0">
						<h2 className="text-sm font-medium text-basalt-foreground">Device Tokens</h2>
						<p className="text-xs text-basalt-muted-foreground">
							Generate tokens for programmatic API access (e.g. macOS app).
						</p>
					</div>
				</div>
				{!showCreate && (
					<Button variant="outline" size="sm" onClick={() => setShowCreate(true)}>
						<Plus className="h-3.5 w-3.5" />
						New Token
					</Button>
				)}
			</div>

			{/* Newly created token banner */}
			{newlyCreated && (
				<div className="mb-4 space-y-2 rounded-basalt-md border border-basalt-success/30 bg-basalt-success-tint p-3">
					<p className="text-xs font-medium text-basalt-success">
						Token created! Copy it now — it won&apos;t be shown again.
					</p>
					<ClipboardText
						text={newlyCreated.token}
						copyLabel="Copy device token"
						className="w-full justify-between"
					/>
					<Button variant="link" size="sm" onClick={handleDismissNewToken}>
						I&apos;ve copied the token, dismiss
					</Button>
				</div>
			)}

			{/* Create form */}
			{showCreate && (
				<div className="mb-4 flex flex-wrap items-end gap-2">
					<div className="min-w-0 flex-1 space-y-2">
						<Label htmlFor="device-token-name" className="text-sm">
							Token name
						</Label>
						<Input
							id="device-token-name"
							value={newTokenName}
							onChange={(e) => setNewTokenName(e.target.value)}
							placeholder='e.g. "MacBook Pro", "Office Mac"'
							autoFocus
							onKeyDown={(e) => {
								if (e.key === "Enter") handleCreate();
								if (e.key === "Escape") {
									setShowCreate(false);
									setNewTokenName("");
								}
							}}
						/>
					</div>
					<Button size="sm" onClick={handleCreate} disabled={creating || !newTokenName.trim()}>
						{creating ? (
							<Loader2 className="h-3.5 w-3.5 animate-spin" />
						) : (
							<Plus className="h-3.5 w-3.5" />
						)}
						Create
					</Button>
					<Button
						variant="ghost"
						size="sm"
						onClick={() => {
							setShowCreate(false);
							setNewTokenName("");
						}}
					>
						Cancel
					</Button>
				</div>
			)}

			{/* Token list */}
			{tokens.length === 0 ? (
				<Empty
					title="No device tokens yet."
					description="Create one to connect your macOS app or other devices."
					icon={<Smartphone className="h-6 w-6" strokeWidth={1.5} />}
				/>
			) : (
				<div className="space-y-2">
					{tokens.map((token) => (
						<div
							key={token.id}
							className="flex items-center justify-between gap-2 rounded-basalt-md border border-basalt-border px-3 py-3"
						>
							<div className="min-w-0 flex-1">
								<div className="flex flex-wrap items-center gap-2">
									<span className="truncate text-sm font-medium">{token.name}</span>
									{token.lastUsedAt && (
										<Badge variant="soft">Used {formatRelativeTime(token.lastUsedAt)}</Badge>
									)}
								</div>
								<p className="text-xs text-basalt-muted-foreground">
									Created {formatRelativeTime(token.createdAt)}
								</p>
							</div>
							<Button
								variant="ghost"
								size="icon-sm"
								aria-label={`Delete token ${token.name}`}
								className="text-basalt-muted-foreground hover:text-basalt-danger"
								onClick={() => handleDelete(token.id)}
								disabled={deletingId === token.id}
							>
								{deletingId === token.id ? (
									<Loader2 className="h-3.5 w-3.5 animate-spin" />
								) : (
									<Trash2 className="h-3.5 w-3.5" />
								)}
							</Button>
						</div>
					))}
				</div>
			)}
		</LayerCard>
	);
}
