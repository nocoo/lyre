import {
	AI_PROVIDERS,
	type AiProvider,
	ALL_PROVIDER_IDS,
	type AuthType,
	CUSTOM_PROVIDER_INFO,
	type SdkType,
} from "@lyre/api/contracts/ai";
import { Badge, Button, Input, Label, Switch } from "@nocoo/basalt";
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
import { Bot, Check, Loader2, Plug, Save, X } from "@nocoo/basalt/icons";
import { useCallback, useEffect, useState } from "react";

interface AiSettings {
	provider: AiProvider | "";
	apiKey: string;
	hasApiKey: boolean;
	model: string;
	autoSummarize: boolean;
	baseURL: string;
	sdkType: SdkType | "";
	authType: AuthType | "";
}

type TestStatus = "idle" | "testing" | "success" | "error";

/** Special value used in the model dropdown to indicate custom input. */
const CUSTOM_MODEL_VALUE = "__custom__";
const NONE_PROVIDER_VALUE = "__none__";
const DEFAULT_AUTH_VALUE = "__default__";

export function AiSettingsSection() {
	const [settings, setSettings] = useState<AiSettings>({
		provider: "",
		apiKey: "",
		hasApiKey: false,
		model: "",
		autoSummarize: false,
		baseURL: "",
		sdkType: "",
		authType: "",
	});
	const [apiKeyInput, setApiKeyInput] = useState("");
	const [apiKeyChanged, setApiKeyChanged] = useState(false);
	const [customModelInput, setCustomModelInput] = useState("");
	const [isCustomModel, setIsCustomModel] = useState(false);
	const [saving, setSaving] = useState(false);
	const [saved, setSaved] = useState(false);
	const [testStatus, setTestStatus] = useState<TestStatus>("idle");
	const [testError, setTestError] = useState("");
	const [loaded, setLoaded] = useState(false);

	// Load settings on mount
	useEffect(() => {
		fetch("/api/settings/ai")
			.then((r) => r.json())
			.then((data: AiSettings) => {
				setSettings(data);
				setApiKeyInput(data.apiKey); // masked key

				// Determine if the saved model is a custom one (not in presets)
				if (data.provider && data.provider !== "custom" && data.model) {
					const info = AI_PROVIDERS[data.provider as Exclude<AiProvider, "custom">];
					if (info && !info.models.includes(data.model)) {
						setIsCustomModel(true);
						setCustomModelInput(data.model);
					}
				} else if (data.provider === "custom" && data.model) {
					setCustomModelInput(data.model);
				}

				setLoaded(true);
			})
			.catch(() => setLoaded(true));
	}, []);

	// Get provider info for current selection
	const isCustomProvider = settings.provider === "custom";
	const providerInfo =
		settings.provider && !isCustomProvider
			? AI_PROVIDERS[settings.provider as Exclude<AiProvider, "custom">]
			: null;
	const presetModels = providerInfo?.models ?? [];

	const handleSave = useCallback(async () => {
		setSaving(true);
		setSaved(false);
		try {
			const body: Record<string, unknown> = {
				provider: settings.provider,
				model: settings.model,
				autoSummarize: settings.autoSummarize,
			};
			// Only send apiKey if user actually changed it
			if (apiKeyChanged) {
				body.apiKey = apiKeyInput;
			}
			// Include custom provider fields
			if (isCustomProvider) {
				body.baseURL = settings.baseURL;
				body.sdkType = settings.sdkType;
				body.authType = settings.authType;
			}
			const res = await fetch("/api/settings/ai", {
				method: "PUT",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(body),
			});
			if (res.ok) {
				const data = await res.json();
				setSettings(data);
				setApiKeyInput(data.apiKey);
				setApiKeyChanged(false);
				setSaved(true);
				setTimeout(() => setSaved(false), 2000);
			}
		} finally {
			setSaving(false);
		}
	}, [settings, apiKeyInput, apiKeyChanged, isCustomProvider]);

	const handleTest = useCallback(async () => {
		// Save first if there are pending changes
		if (apiKeyChanged || !settings.hasApiKey) {
			await handleSave();
		}
		setTestStatus("testing");
		setTestError("");
		try {
			const res = await fetch("/api/settings/ai/test", { method: "POST" });
			const raw = await res.text();
			let data: { success?: boolean; error?: string } = {};
			try {
				data = JSON.parse(raw);
			} catch {
				// Edge / gateway returned non-JSON (HTML error page). Surface the
				// status code + the first chunk of text instead of a JSON parse error.
				setTestStatus("error");
				setTestError(`HTTP ${res.status}: ${raw.slice(0, 160).trim() || "(empty)"}`);
				setTimeout(() => setTestStatus("idle"), 4000);
				return;
			}
			if (data.success) {
				setTestStatus("success");
			} else {
				setTestStatus("error");
				setTestError(data.error || "Connection failed");
			}
		} catch {
			setTestStatus("error");
			setTestError("Network error");
		}
		setTimeout(() => setTestStatus("idle"), 4000);
	}, [apiKeyChanged, settings.hasApiKey, handleSave]);

	/** Handle provider change — reset model to first preset or empty. */
	const handleProviderChange = useCallback((value: string) => {
		const provider = (value === NONE_PROVIDER_VALUE ? "" : value) as AiProvider | "";
		setTestStatus("idle");
		setIsCustomModel(false);
		setCustomModelInput("");

		if (!provider) {
			setSettings((s) => ({
				...s,
				provider: "",
				model: "",
				baseURL: "",
				sdkType: "",
				authType: "",
			}));
			return;
		}

		if (provider === "custom") {
			setSettings((s) => ({
				...s,
				provider: "custom",
				model: "",
				sdkType: s.sdkType || "openai",
			}));
			return;
		}

		const info = AI_PROVIDERS[provider as Exclude<AiProvider, "custom">];
		setSettings((s) => ({
			...s,
			provider,
			model: info?.defaultModel ?? "",
		}));
	}, []);

	/** Handle model dropdown change. */
	const handleModelSelect = useCallback(
		(value: string) => {
			if (value === CUSTOM_MODEL_VALUE) {
				setIsCustomModel(true);
				setSettings((s) => ({ ...s, model: customModelInput }));
			} else {
				setIsCustomModel(false);
				setCustomModelInput("");
				setSettings((s) => ({ ...s, model: value }));
			}
		},
		[customModelInput],
	);

	if (!loaded) {
		return (
			<LayerCard className="h-full min-w-0">
				<div className="mb-4 flex items-center gap-3">
					<Skeleton variant="block" width={36} height={36} className="shrink-0" />
					<div className="min-w-0 flex-1 space-y-2">
						<Skeleton width={128} height={16} className="max-w-full" />
						<Skeleton width={224} height={12} className="max-w-full" />
					</div>
				</div>
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					{Array.from({ length: 4 }, (_, i) => `ai-field-${i}`).map((key) => (
						<div key={key} className="min-w-0 space-y-2">
							<Skeleton width={64} height={12} />
							<Skeleton variant="block" height={36} />
						</div>
					))}
				</div>
				<div className="mt-4 flex flex-wrap items-center gap-2">
					<Skeleton variant="block" width={80} height={32} />
					<Skeleton variant="block" width={128} height={32} />
				</div>
			</LayerCard>
		);
	}

	return (
		<LayerCard className="h-full min-w-0">
			<div className="mb-4 flex items-center gap-3">
				<div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-basalt-md bg-basalt-secondary">
					<Bot className="h-4 w-4 text-basalt-muted-foreground" strokeWidth={1.5} />
				</div>
				<div className="min-w-0">
					<h2 className="text-sm font-medium text-basalt-foreground">AI Configuration</h2>
					<p className="text-xs text-basalt-muted-foreground">
						Configure LLM provider for AI-powered summaries.
					</p>
				</div>
			</div>

			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				{/* Provider */}
				<Select
					value={settings.provider || NONE_PROVIDER_VALUE}
					onValueChange={handleProviderChange}
				>
					<Field label="Provider" htmlFor="ai-provider" className="min-w-0">
						<SelectTrigger id="ai-provider" className="w-full">
							<SelectValue placeholder="Select a provider..." />
						</SelectTrigger>
					</Field>
					<SelectContent>
						<SelectItem value={NONE_PROVIDER_VALUE}>Select a provider...</SelectItem>
						{ALL_PROVIDER_IDS.map((id) => {
							const label =
								id === "custom" ? CUSTOM_PROVIDER_INFO.label : (AI_PROVIDERS[id]?.label ?? id);
							return (
								<SelectItem key={id} value={id}>
									{label}
								</SelectItem>
							);
						})}
					</SelectContent>
				</Select>

				{/* Model — dropdown with presets + custom option (built-in providers) */}
				{!isCustomProvider &&
					(presetModels.length > 0 && !isCustomModel ? (
						<Select
							value={presetModels.includes(settings.model) ? settings.model : CUSTOM_MODEL_VALUE}
							onValueChange={handleModelSelect}
						>
							<Field label="Model" htmlFor="ai-model" className="min-w-0">
								<SelectTrigger id="ai-model" className="w-full">
									<SelectValue />
								</SelectTrigger>
							</Field>
							<SelectContent>
								{presetModels.map((m) => (
									<SelectItem key={m} value={m}>
										{m}
									</SelectItem>
								))}
								<SelectItem value={CUSTOM_MODEL_VALUE}>Custom model...</SelectItem>
							</SelectContent>
						</Select>
					) : presetModels.length > 0 && isCustomModel ? (
						<div className="min-w-0 space-y-2">
							<Label htmlFor="ai-custom-model" className="text-sm">
								Model
							</Label>
							<div className="flex gap-1">
								<Input
									id="ai-custom-model"
									value={customModelInput}
									onChange={(e) => {
										setCustomModelInput(e.target.value);
										setSettings((s) => ({ ...s, model: e.target.value }));
									}}
									placeholder="Enter model name"
									className="min-w-0 flex-1"
								/>
								<Button
									variant="ghost"
									size="icon"
									aria-label="Back to preset models"
									onClick={() => {
										setIsCustomModel(false);
										setCustomModelInput("");
										setSettings((s) => ({
											...s,
											model: presetModels[0] ?? "",
										}));
									}}
								>
									<X className="h-3.5 w-3.5" />
								</Button>
							</div>
						</div>
					) : (
						<div className="min-w-0 space-y-2">
							<Label htmlFor="ai-model-input" className="text-sm">
								Model
							</Label>
							<Input
								id="ai-model-input"
								value={settings.model}
								onChange={(e) => setSettings((s) => ({ ...s, model: e.target.value }))}
								placeholder={providerInfo?.defaultModel ?? "Select provider first"}
							/>
						</div>
					))}

				{/* Model — free text for custom provider */}
				{isCustomProvider && (
					<div className="min-w-0 space-y-2">
						<Label htmlFor="ai-model-custom" className="text-sm">
							Model
						</Label>
						<Input
							id="ai-model-custom"
							value={settings.model}
							onChange={(e) => setSettings((s) => ({ ...s, model: e.target.value }))}
							placeholder="Enter model name"
						/>
					</div>
				)}

				{/* Custom provider: Base URL */}
				{isCustomProvider && (
					<div className="min-w-0 space-y-2">
						<Label htmlFor="ai-base-url" className="text-sm">
							Base URL
						</Label>
						<Input
							id="ai-base-url"
							value={settings.baseURL}
							onChange={(e) => setSettings((s) => ({ ...s, baseURL: e.target.value }))}
							placeholder="https://api.example.com/v1"
						/>
					</div>
				)}

				{/* Custom provider: SDK Type */}
				{isCustomProvider && (
					<Select
						value={settings.sdkType || "openai"}
						onValueChange={(value) =>
							setSettings((s) => ({
								...s,
								sdkType: value as SdkType,
							}))
						}
					>
						<Field label="SDK Protocol" htmlFor="ai-sdk-type" className="min-w-0">
							<SelectTrigger id="ai-sdk-type" className="w-full">
								<SelectValue />
							</SelectTrigger>
						</Field>
						<SelectContent>
							<SelectItem value="openai">OpenAI</SelectItem>
							<SelectItem value="anthropic">Anthropic</SelectItem>
						</SelectContent>
					</Select>
				)}

				{/* Custom provider: Auth Header */}
				{isCustomProvider && (
					<Select
						value={settings.authType || DEFAULT_AUTH_VALUE}
						onValueChange={(value) =>
							setSettings((s) => ({
								...s,
								authType: value === DEFAULT_AUTH_VALUE ? "" : (value as AuthType),
							}))
						}
					>
						<Field label="Auth Header" htmlFor="ai-auth-type" className="min-w-0">
							<SelectTrigger id="ai-auth-type" className="w-full">
								<SelectValue />
							</SelectTrigger>
						</Field>
						<SelectContent>
							<SelectItem value={DEFAULT_AUTH_VALUE}>Default (x-api-key / Bearer)</SelectItem>
							<SelectItem value="bearer">Force Bearer</SelectItem>
						</SelectContent>
					</Select>
				)}

				{/* API Key */}
				<div className="min-w-0 space-y-2 sm:col-span-2">
					<Label htmlFor="ai-api-key" className="text-sm">
						API Key
					</Label>
					<Input
						id="ai-api-key"
						type="password"
						value={apiKeyInput}
						onChange={(e) => {
							setApiKeyInput(e.target.value);
							setApiKeyChanged(true);
						}}
						placeholder="Enter your API key"
					/>
				</div>

				{/* Auto-summarize toggle */}
				<div className="flex items-start justify-between gap-4 sm:col-span-2">
					<div className="min-w-0">
						<Label htmlFor="ai-auto-summarize" className="text-sm">
							Auto-summarize
						</Label>
						<p className="mt-1 text-xs text-basalt-muted-foreground">
							Automatically generate a summary when transcription completes.
						</p>
					</div>
					<Switch
						id="ai-auto-summarize"
						checked={settings.autoSummarize}
						onCheckedChange={(checked) =>
							setSettings((s) => ({
								...s,
								autoSummarize: checked,
							}))
						}
					/>
				</div>
			</div>

			{/* Actions */}
			<div className="mt-4 flex flex-wrap items-center gap-2">
				<Button onClick={handleSave} disabled={saving || !settings.provider} size="sm">
					{saving ? (
						<Loader2 className="h-3.5 w-3.5 animate-spin" />
					) : saved ? (
						<Check className="h-3.5 w-3.5" />
					) : (
						<Save className="h-3.5 w-3.5" strokeWidth={1.5} />
					)}
					{saved ? "Saved" : "Save"}
				</Button>

				<Button
					variant="outline"
					onClick={handleTest}
					disabled={
						testStatus === "testing" ||
						!settings.provider ||
						(!settings.hasApiKey && !apiKeyChanged)
					}
					size="sm"
				>
					{testStatus === "testing" ? (
						<Loader2 className="h-3.5 w-3.5 animate-spin" />
					) : (
						<Plug className="h-3.5 w-3.5" strokeWidth={1.5} />
					)}
					Test Connection
				</Button>

				{testStatus === "success" && (
					<Badge tone="success">
						<Check className="h-3 w-3" />
						Connected
					</Badge>
				)}
				{testStatus === "error" && (
					<Badge tone="danger">
						<X className="h-3 w-3" />
						{testError}
					</Badge>
				)}
			</div>
		</LayerCard>
	);
}
