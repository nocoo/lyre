import { ASR_FILETRANS_MODELS, DEFAULT_ASR_MODEL } from "@lyre/api/contracts/asr";
import { Button, Label } from "@nocoo/basalt";
import { LayerCard } from "@nocoo/basalt/components/layer-card";
import { AudioWaveform, Check, Loader2, Save } from "@nocoo/basalt/icons";
import { useCallback, useEffect, useState } from "react";

import { Skeleton } from "@/components/skeleton";

interface AsrSettings {
	model: string;
}

export function AsrSettingsSection() {
	const [model, setModel] = useState<string>(DEFAULT_ASR_MODEL);
	const [saving, setSaving] = useState(false);
	const [saved, setSaved] = useState(false);
	const [loaded, setLoaded] = useState(false);

	useEffect(() => {
		fetch("/api/settings/asr")
			.then((r) => r.json())
			.then((data: AsrSettings) => {
				setModel(data.model);
				setLoaded(true);
			})
			.catch(() => setLoaded(true));
	}, []);

	const handleSave = useCallback(async () => {
		setSaving(true);
		setSaved(false);
		try {
			const res = await fetch("/api/settings/asr", {
				method: "PUT",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ model }),
			});
			if (res.ok) {
				const data: AsrSettings = await res.json();
				setModel(data.model);
				setSaved(true);
				setTimeout(() => setSaved(false), 2000);
			}
		} finally {
			setSaving(false);
		}
	}, [model]);

	if (!loaded) {
		return (
			<LayerCard className="p-5 h-full flex flex-col">
				<div className="mb-4 flex items-center gap-3">
					<Skeleton className="h-9 w-9 rounded-lg" />
					<div className="space-y-1.5">
						<Skeleton className="h-4 w-32" />
						<Skeleton className="h-3 w-56" />
					</div>
				</div>
				<div className="space-y-1.5">
					<Skeleton className="h-3 w-16" />
					<Skeleton className="h-9 w-full rounded-md" />
				</div>
				<div className="mt-auto pt-4">
					<Skeleton className="h-8 w-20 rounded-md" />
				</div>
			</LayerCard>
		);
	}

	return (
		<LayerCard className="p-5 h-full flex flex-col">
			<div className="mb-4 flex items-center gap-3">
				<div className="flex h-9 w-9 items-center justify-center rounded-lg bg-basalt-secondary">
					<AudioWaveform className="h-4 w-4 text-basalt-muted-foreground" strokeWidth={1.5} />
				</div>
				<div>
					<h2 className="text-sm font-medium text-basalt-foreground">ASR Configuration</h2>
					<p className="text-xs text-basalt-muted-foreground">
						Cloud model for uploads without a local transcript and explicit re-transcription.
					</p>
				</div>
			</div>
			<p className="mb-4 text-xs text-basalt-muted-foreground">
				The macOS app uses local Whisper by default, then uploads its transcript. Configure paths,
				language and CPU threads in the app’s Local STT settings. Cloud recognition runs only if
				local recognition is disabled or fails.
			</p>

			<div>
				<Label className="text-sm">Model</Label>
				<select
					value={model}
					onChange={(e) => setModel(e.target.value)}
					className="mt-1 h-9 w-full rounded-md border border-basalt-border bg-basalt-control px-3 pr-8 text-sm"
				>
					{ASR_FILETRANS_MODELS.map((m) => (
						<option key={m} value={m}>
							{m}
						</option>
					))}
				</select>
			</div>

			<div className="mt-auto pt-4">
				<Button onClick={handleSave} disabled={saving} className="gap-2" size="sm">
					{saving ? (
						<Loader2 className="h-3.5 w-3.5 animate-spin" />
					) : saved ? (
						<Check className="h-3.5 w-3.5" />
					) : (
						<Save className="h-3.5 w-3.5" strokeWidth={1.5} />
					)}
					{saved ? "Saved" : "Save"}
				</Button>
			</div>
		</LayerCard>
	);
}
