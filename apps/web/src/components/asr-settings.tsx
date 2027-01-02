import { ASR_FILETRANS_MODELS, DEFAULT_ASR_MODEL } from "@lyre/api/contracts/asr";
import { Button } from "@nocoo/basalt";
import { Field } from "@nocoo/basalt/components/field";
import { LayerCard } from "@nocoo/basalt/components/layer-card";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@nocoo/basalt/components/select";
import { Skeleton } from "@nocoo/basalt/components/skeleton";
import { AudioWaveform, Check, Loader2, Save } from "@nocoo/basalt/icons";
import { useCallback, useEffect, useState } from "react";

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
			<LayerCard className="flex h-full min-w-0 flex-col">
				<div className="mb-4 flex items-center gap-3">
					<Skeleton variant="block" width={36} height={36} className="shrink-0" />
					<div className="min-w-0 flex-1 space-y-2">
						<Skeleton width={128} height={16} className="max-w-full" />
						<Skeleton width={224} height={12} className="max-w-full" />
					</div>
				</div>
				<div className="space-y-2">
					<Skeleton width={64} height={12} />
					<Skeleton variant="block" height={36} />
				</div>
				<div className="mt-auto pt-4">
					<Skeleton variant="block" width={80} height={32} />
				</div>
			</LayerCard>
		);
	}

	return (
		<LayerCard className="flex h-full min-w-0 flex-col">
			<div className="mb-4 flex items-center gap-3">
				<div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-basalt-md bg-basalt-secondary">
					<AudioWaveform className="h-4 w-4 text-basalt-muted-foreground" strokeWidth={1.5} />
				</div>
				<div className="min-w-0">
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

			<Select value={model} onValueChange={setModel}>
				<Field label="Model" htmlFor="asr-model">
					<SelectTrigger id="asr-model" className="w-full">
						<SelectValue />
					</SelectTrigger>
				</Field>
				<SelectContent>
					{ASR_FILETRANS_MODELS.map((m) => (
						<SelectItem key={m} value={m}>
							{m}
						</SelectItem>
					))}
				</SelectContent>
			</Select>

			<div className="mt-auto pt-4">
				<Button onClick={handleSave} disabled={saving} size="sm">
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
