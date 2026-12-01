import type {
  BoundaryAnswer,
  BoundaryAnswerValue,
  BoundaryQuestion,
  ReviewItemDetail,
  ReviewBatch,
  ReviewLabelInput,
  ReviewNext,
  ReviewQuery,
  FavAnswersOut,
  FavBatch,
  FavItemDetail,
  FavNext,
  FavSaved,
  ReviewSaved,
  CountryAttribution,
  CountryCount,
  CampaignCoverage,
  CampaignHeadline,
  DigestDefinition,
  DigestDefinitionCreate,
  DigestDefinitionPatch,
  DigestResultDetail,
  DomainScoringDetail,
  EnrichmentSettings,
  EnrichmentSettingsPatch,
  FavorabilityStats,
  JobRun,
  Mention,
  MentionsListResponse,
  QueryExamplesResponse,
  NarrativesResponse,
  Overview,
  PickupsResponse,
  PromptTemplateOut,
  Report,
  QueryCorrectionIn,
  QueryCorrectionOut,
  ReportPreview,
  RssFeed,
  ScopeParam,
  TopicGroup,
  TopicGroupCreate,
  TopicGroupPatch,
  RssFeedCreate,
  RssFeedPatch,
  SegmentReportRequest,
  ScoreBand,
  SourceCount,
  StanceLabel,
  TimelinePoint,
  Topic,
  TopicAstPatch,
  TopicCreateOut,
  TopicPatch,
} from "./types";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "ApiError";
  }
}

const API_URL = process.env.NEXT_PUBLIC_API_URL;

if (!API_URL) {
  throw new Error("NEXT_PUBLIC_API_URL is not set");
}

async function extractDetail(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { detail?: unknown; error?: unknown };
    if (typeof data.detail === "string") return data.detail;
    if (Array.isArray(data.detail)) {
      return data.detail
        .map((d: { loc?: unknown[]; msg?: string }) => {
          const loc = Array.isArray(d.loc) ? d.loc.slice(1).join(".") : "";
          return loc ? `${loc}: ${d.msg ?? ""}` : (d.msg ?? "");
        })
        .filter(Boolean)
        .join("; ");
    }
    if (typeof data.error === "string") return data.error;
  } catch {
    // not JSON
  }
  return fallback;
}

async function api<T>(
  path: string,
  init?: { method?: string; body?: unknown; expectNoContent?: boolean },
): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method: init?.method ?? "GET",
    headers: init?.body ? { "Content-Type": "application/json" } : undefined,
    body: init?.body ? JSON.stringify(init.body) : undefined,
  });
  if (!res.ok) {
    const message = await extractDetail(res, `API ${path} failed: ${res.status}`);
    throw new ApiError(res.status, message);
  }
  if (init?.expectNoContent || res.status === 204) {
    return undefined as T;
  }
  return res.json();
}

// Hits local Next.js Route Handlers that inject the admin key server-side.
// Distinct from `api<T>` because admin paths live on our own origin, not
// the backend at API_URL. Error extraction is richer: FastAPI returns
// `{"detail": "..."}` (or an array for validation errors) and we surface
// it verbatim so 422/400/500 messages reach the operator.
async function localApi<T>(
  path: string,
  init: { method: string; body?: unknown },
): Promise<T> {
  const res = await fetch(path, {
    method: init.method,
    headers: init.body ? { "Content-Type": "application/json" } : undefined,
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
  if (!res.ok) {
    let message = `request failed: ${res.status}`;
    try {
      const data = (await res.json()) as { detail?: unknown; error?: unknown };
      if (typeof data.detail === "string") {
        message = data.detail;
      } else if (Array.isArray(data.detail)) {
        message = data.detail
          .map((d: { loc?: unknown[]; msg?: string }) => {
            const loc = Array.isArray(d.loc) ? d.loc.join(".") : "";
            return loc ? `${loc}: ${d.msg ?? ""}` : (d.msg ?? "");
          })
          .filter(Boolean)
          .join("; ");
      } else if (typeof data.error === "string") {
        message = data.error;
      }
    } catch {
      // body wasn't JSON — keep generic message
    }
    throw new ApiError(res.status, message);
  }
  return res.json();
}

// Scope → query params. A bare number means {topic_id} (back-compat).
function scopeQuery(scope: ScopeParam): URLSearchParams {
  const qs = new URLSearchParams();
  if (typeof scope === "number") qs.set("topic_id", String(scope));
  else if ("group_id" in scope) qs.set("group_id", String(scope.group_id));
  else qs.set("topic_id", String(scope.topic_id));
  return qs;
}

type MentionsParams = {
  scope: ScopeParam;
  limit?: number;
  offset?: number;
  search?: string;
  stance_label?: StanceLabel;
  enriched?: boolean;
  source_domain?: string;
  date_from?: string;
  date_to?: string;
  source?: "gn" | "gdelt" | "firehose" | "rss";
  score_band?: ScoreBand;
  country_iso2?: string;
  // "recent" (default) — chronological; "priority" — order by source
  // standing (trust band, then reach), coupled to Top sources sort.
  sort?: "recent" | "priority";
  // Campaign live panel: only rows outside the GKG selection (GN/RSS).
  exclude_gkg?: boolean;
};

export const apiClient = {
  topics: () => api<Topic[]>("/api/topics"),

  // Rename / pause / resume. Goes through the admin proxy, which keeps
  // only {name, is_active}.
  updateTopic: (id: number, patch: TopicPatch) =>
    localApi<Topic>(`/api/admin/topics/${id}`, { method: "PATCH", body: patch }),

  narratives: () => api<NarrativesResponse>("/api/narratives"),

  createTopic: (phrase: string) =>
    localApi<TopicCreateOut>("/api/admin/topics", {
      method: "POST",
      body: { phrase },
    }),

  updateTopicAst: (id: number, patch: TopicAstPatch) =>
    localApi<TopicCreateOut>(`/api/admin/topics/${id}/ast`, {
      method: "PATCH",
      body: patch,
    }),

  mentions: (params: MentionsParams) => {
    const qs = scopeQuery(params.scope);
    if (params.limit !== undefined) qs.set("limit", String(params.limit));
    if (params.offset !== undefined) qs.set("offset", String(params.offset));
    if (params.search) qs.set("search", params.search);
    if (params.stance_label) qs.set("stance_label", params.stance_label);
    if (params.enriched !== undefined) qs.set("enriched", String(params.enriched));
    if (params.source_domain) qs.set("source_domain", params.source_domain);
    if (params.date_from) qs.set("date_from", params.date_from);
    if (params.date_to) qs.set("date_to", params.date_to);
    if (params.source) qs.set("source", params.source);
    if (params.score_band) qs.set("score_band", params.score_band);
    if (params.country_iso2) qs.set("country_iso2", params.country_iso2);
    if (params.sort && params.sort !== "recent") qs.set("sort", params.sort);
    if (params.exclude_gkg) qs.set("exclude_gkg", "true");
    return api<MentionsListResponse>(`/api/mentions?${qs}`);
  },

  /** One example per story of a query (Dashboards → Monthly report). */
  queryExamples: (p: { topicId: number; dateFrom: string; dateTo: string; country?: string | null; n?: number }) => {
    const qs = new URLSearchParams({ topic_id: String(p.topicId), date_from: p.dateFrom, date_to: p.dateTo });
    if (p.country) qs.set("country_iso2", p.country);
    if (p.n) qs.set("n", String(p.n));
    return api<QueryExamplesResponse>(`/api/stats/examples?${qs}`);
  },

  timeline: (
    scope: ScopeParam,
    days = 7,
    granularity: "hour" | "day" = "day",
    country_iso2?: string | null,
    range?: { date_from: string; date_to: string },
    // The article-list filters, so the chart counts what the list shows.
    filters?: {
      stance_label?: StanceLabel;
      source?: "gn" | "gdelt" | "firehose" | "rss";
      source_domain?: string | null;
    },
  ) => {
    const qs = scopeQuery(scope);
    qs.set("days", String(days));
    qs.set("granularity", granularity);
    if (country_iso2) qs.set("country_iso2", country_iso2);
    if (filters?.stance_label) qs.set("stance_label", filters.stance_label);
    if (filters?.source) qs.set("source", filters.source);
    if (filters?.source_domain) qs.set("source_domain", filters.source_domain);
    // Explicit range overrides `days` (one point per day/hour it touches).
    if (range) {
      qs.set("date_from", range.date_from);
      qs.set("date_to", range.date_to);
    }
    return api<TimelinePoint[]>(`/api/stats/timeline?${qs}`);
  },

  favorability: (
    scope: ScopeParam,
    opts: {
      date_from: string;
      date_to: string;
      country_iso2?: string | null;
      source?: "gn" | "gdelt" | "firehose" | "rss";
      source_domain?: string | null;
    },
  ) => {
    const qs = scopeQuery(scope);
    qs.set("date_from", opts.date_from);
    qs.set("date_to", opts.date_to);
    if (opts.country_iso2) qs.set("country_iso2", opts.country_iso2);
    if (opts.source) qs.set("source", opts.source);
    if (opts.source_domain) qs.set("source_domain", opts.source_domain);
    return api<FavorabilityStats>(`/api/stats/favorability?${qs}`);
  },

  topSources: (
    scope: ScopeParam,
    days = 7,
    limit = 10,
    country_iso2?: string | null,
    extra?: {
      source?: "gn" | "gdelt" | "firehose" | "rss";
      stance_label?: StanceLabel;
      score_band?: ScoreBand;
      // "mentions" (default) — volume order; "priority" — trust-gated,
      // reach-ranked "who to watch" order (Decision 34 follow-up).
      sort?: "mentions" | "priority";
      date_from?: string;
      date_to?: string;
      exclude_gkg?: boolean;
    },
  ) => {
    const qs = scopeQuery(scope);
    qs.set("days", String(days));
    qs.set("limit", String(limit));
    if (extra?.exclude_gkg) qs.set("exclude_gkg", "true");
    if (country_iso2) qs.set("country_iso2", country_iso2);
    if (extra?.source) qs.set("source", extra.source);
    if (extra?.stance_label) qs.set("stance_label", extra.stance_label);
    if (extra?.score_band) qs.set("score_band", extra.score_band);
    if (extra?.sort && extra.sort !== "mentions") qs.set("sort", extra.sort);
    if (extra?.date_from) qs.set("date_from", extra.date_from);
    if (extra?.date_to) qs.set("date_to", extra.date_to);
    return api<SourceCount[]>(`/api/stats/sources?${qs}`);
  },

  // Distinct source-domain count for the "Sources" KPI (period-scoped, with
  // date-range + country/source/score_band filters). Backed by the
  // /stats/sources/count endpoint so the previous-period delta is one cheap
  // call per window.
  sourcesCount: (
    scope: ScopeParam,
    opts: {
      days?: number;
      country_iso2?: string | null;
      source?: "gn" | "gdelt" | "firehose" | "rss";
      score_band?: ScoreBand;
      date_from?: string;
      date_to?: string;
    } = {},
  ) => {
    const qs = scopeQuery(scope);
    if (opts.days !== undefined) qs.set("days", String(opts.days));
    if (opts.country_iso2) qs.set("country_iso2", opts.country_iso2);
    if (opts.source) qs.set("source", opts.source);
    if (opts.score_band) qs.set("score_band", opts.score_band);
    if (opts.date_from) qs.set("date_from", opts.date_from);
    if (opts.date_to) qs.set("date_to", opts.date_to);
    return api<{ count: number }>(`/api/stats/sources/count?${qs}`);
  },

  countries: (
    scope: ScopeParam,
    days = 7,
    limit = 25,
    opts?: { date_from?: string; date_to?: string },
  ) => {
    const qs = scopeQuery(scope);
    qs.set("days", String(days));
    qs.set("limit", String(limit));
    if (opts?.date_from) qs.set("date_from", opts.date_from);
    if (opts?.date_to) qs.set("date_to", opts.date_to);
    return api<CountryCount[]>(`/api/stats/countries?${qs}`);
  },

  // Campaign GKG measurement (PLAN §9, backend PR #17).
  campaignCoverage: () => api<CampaignCoverage>("/api/campaign/coverage"),

  campaignHeadline: (
    scope: ScopeParam,
    opts: {
      date_from: string;
      date_to: string;
      selector_version?: string | null;
      country_iso2?: string | null;
      /** Start of the EARLIER window of a comparison — the same value for
       *  both windows, so their like-for-like figures cover the same sources. */
      compare_from?: string | null;
    },
  ) => {
    const qs = scopeQuery(scope);
    qs.set("date_from", opts.date_from);
    qs.set("date_to", opts.date_to);
    if (opts.compare_from) qs.set("compare_from", opts.compare_from);
    // Pass the coverage selector verbatim so both windows are measured by
    // the same selector (otherwise mixed_selector_versions can flip on).
    if (opts.selector_version) qs.set("selector_version", opts.selector_version);
    if (opts.country_iso2) qs.set("country_iso2", opts.country_iso2);
    // KPI grid doesn't render the item list — skip it.
    qs.set("u_limit", "0");
    return api<CampaignHeadline>(`/api/campaign/headline?${qs}`);
  },

  campaignPickups: (opts: { date_from: string; date_to: string; limit?: number }) => {
    const qs = new URLSearchParams();
    qs.set("date_from", opts.date_from);
    qs.set("date_to", opts.date_to);
    if (opts.limit !== undefined) qs.set("limit", String(opts.limit));
    return api<PickupsResponse>(`/api/campaign/pickups?${qs}`);
  },

  jobRuns: (limit = 20) => api<JobRun[]>(`/api/jobs/runs?limit=${limit}`),

  overview: (scope: ScopeParam) => {
    const qs = scopeQuery(scope);
    return api<Overview>(`/api/stats/overview?${qs}`);
  },

  domainScoring: (domain: string) =>
    api<DomainScoringDetail>(
      `/api/scoring/news_domain/${encodeURIComponent(domain)}`,
    ),

  domainCountry: (domain: string) =>
    api<CountryAttribution>(
      `/api/scoring/country/${encodeURIComponent(domain)}`,
    ),

  patchDomainCountry: (domain: string, country_iso2: string | null) =>
    localApi<CountryAttribution>(
      `/api/admin/country/${encodeURIComponent(domain)}`,
      { method: "PATCH", body: { country_iso2 } },
    ),

  deleteDomainCountry: (domain: string) =>
    localApi<{ ok: true } | CountryAttribution>(
      `/api/admin/country/${encodeURIComponent(domain)}`,
      { method: "DELETE" },
    ),

  enrichMention: (id: number) =>
    localApi<Mention>(`/api/admin/mentions/${id}/enrich`, { method: "POST" }),
  // Editor moves the article to another query or removes it (recorded).
  correctQuery: (mentionId: number, body: QueryCorrectionIn) =>
    localApi<QueryCorrectionOut>(`/api/admin/mentions/${mentionId}/query-correction`, {
      method: "POST",
      body,
    }),

  rssFeeds: () => api<RssFeed[]>("/api/rss-feeds"),

  createRssFeed: (body: RssFeedCreate) =>
    api<RssFeed>("/api/rss-feeds", { method: "POST", body }),

  updateRssFeed: (id: number, patch: RssFeedPatch) =>
    api<RssFeed>(`/api/rss-feeds/${id}`, { method: "PATCH", body: patch }),

  deleteRssFeed: (id: number) =>
    api<void>(`/api/rss-feeds/${id}`, {
      method: "DELETE",
      expectNoContent: true,
    }),

  enrichmentSettings: () =>
    api<EnrichmentSettings>("/api/settings/enrichment"),

  updateEnrichmentSettings: (patch: EnrichmentSettingsPatch) =>
    localApi<EnrichmentSettings>("/api/admin/settings/enrichment", {
      method: "PATCH",
      body: patch,
    }),

  digestDefinitions: (params?: { topic_id?: number; active_only?: boolean }) => {
    const qs = new URLSearchParams();
    if (params?.topic_id !== undefined) qs.set("topic_id", String(params.topic_id));
    if (params?.active_only !== undefined)
      qs.set("active_only", String(params.active_only));
    const suffix = qs.toString() ? `?${qs}` : "";
    return api<DigestDefinition[]>(`/api/digest-definitions${suffix}`);
  },

  createDigestDefinition: (body: DigestDefinitionCreate) =>
    localApi<DigestDefinition>("/api/admin/digest-definitions", {
      method: "POST",
      body,
    }),

  updateDigestDefinition: (id: number, patch: DigestDefinitionPatch) =>
    localApi<DigestDefinition>(`/api/admin/digest-definitions/${id}`, {
      method: "PATCH",
      body: patch,
    }),

  deleteDigestDefinition: (id: number) =>
    localApi<{ deleted: number }>(`/api/admin/digest-definitions/${id}`, {
      method: "DELETE",
    }),

  // PR2 — map-reduce reports + scheduled digest results.

  // Admin proxy: the backend requires X-Admin-Key (spends Gemini money).
  generateSegmentReport: (body: SegmentReportRequest) =>
    localApi<Report>("/api/admin/reports/segment", { method: "POST", body }),

  previewReport: (body: SegmentReportRequest) =>
    api<ReportPreview>("/api/reports/preview", { method: "POST", body }),

  getReport: (id: number) => api<Report>(`/api/reports/${id}`),

  listReports: (
    scope: { topic_id: number } | { group_id: number },
    limit = 20,
  ) => {
    const qs = new URLSearchParams({ limit: String(limit) });
    if ("topic_id" in scope) qs.set("topic_id", String(scope.topic_id));
    else qs.set("group_id", String(scope.group_id));
    return api<Report[]>(`/api/reports?${qs}`);
  },

  digestResults: (digest_definition_id: number, limit = 30) =>
    api<DigestResultDetail[]>(
      `/api/digest-definitions/${digest_definition_id}/results?limit=${limit}`,
    ),

  getDigestResult: (result_id: number) =>
    api<DigestResultDetail>(`/api/digest-definitions/results/${result_id}`),

  latestDigestResult: (digest_definition_id: number) =>
    api<DigestResultDetail>(
      `/api/digest-definitions/${digest_definition_id}/results/latest`,
    ),

  // Narrative-reports PR — operator-editable report prompts.

  prompts: () => api<PromptTemplateOut[]>("/api/settings/prompts"),

  updatePrompt: (key: string, text: string) =>
    localApi<PromptTemplateOut>(
      `/api/admin/settings/prompts/${encodeURIComponent(key)}`,
      { method: "PUT", body: { text } },
    ),

  resetPrompt: (key: string) =>
    localApi<{ reset: string }>(
      `/api/admin/settings/prompts/${encodeURIComponent(key)}`,
      { method: "DELETE" },
    ),

  // Topic groups — reporting scopes over several topics.

  topicGroups: () => api<TopicGroup[]>("/api/topic-groups"),

  createTopicGroup: (body: TopicGroupCreate) =>
    localApi<TopicGroup>("/api/admin/topic-groups", { method: "POST", body }),

  updateTopicGroup: (id: number, patch: TopicGroupPatch) =>
    localApi<TopicGroup>(`/api/admin/topic-groups/${id}`, {
      method: "PATCH",
      body: patch,
    }),

  deleteTopicGroup: (id: number) =>
    localApi<{ deleted: number }>(`/api/admin/topic-groups/${id}`, {
      method: "DELETE",
    }),

  // Review — reads go to the backend directly; writes through the
  // /api/admin/review proxy, which adds the admin key server-side.
  reviewQueries: () => api<{ queries: ReviewQuery[] }>("/api/review/queries"),
  reviewBatches: (editor: string, topics: number[]) =>
    api<ReviewBatch[]>(
      `/api/review/batches?${new URLSearchParams({ editor, topics: topics.join(",") })}`,
    ),
  reviewNext: (
    batchId: number,
    params: { editor: string; topics: number[]; round: number; after?: number },
  ) =>
    api<ReviewNext>(
      `/api/review/batches/${batchId}/next?${new URLSearchParams({
        editor: params.editor,
        topics: params.topics.join(","),
        round: String(params.round),
        after: String(params.after ?? -1),
      })}`,
    ),
  reviewItem: (itemId: number, editor: string) =>
    api<ReviewItemDetail>(`/api/review/items/${itemId}?${new URLSearchParams({ editor })}`),
  saveReviewLabels: (
    itemId: number,
    editor: string,
    labels: ReviewLabelInput[],
    fit?: { taskTopicId: number; betterFitTopicId: number | null },
  ) =>
    localApi<ReviewSaved>(`/api/admin/review/items/${itemId}/labels`, {
      method: "PUT",
      body: {
        editor,
        labels,
        ...(fit ? { task_topic_id: fit.taskTopicId, better_fit_topic_id: fit.betterFitTopicId } : {}),
      },
    }),
  favBatches: (editor: string) =>
    api<FavBatch[]>(`/api/review/favorability/batches?${new URLSearchParams({ editor })}`),
  favNext: (batchId: number, editor: string, after = -1) =>
    api<FavNext>(
      `/api/review/favorability/batches/${batchId}/next?${new URLSearchParams({
        editor,
        after: String(after),
      })}`,
    ),
  favItem: (itemId: number, editor: string) =>
    api<FavItemDetail>(`/api/review/favorability/items/${itemId}?${new URLSearchParams({ editor })}`),
  saveFavLabel: (
    itemId: number,
    body: FavAnswersOut & { editor: string; comment: string | null },
  ) =>
    localApi<FavSaved>(`/api/admin/review/favorability/items/${itemId}/label`, {
      method: "PUT",
      body,
    }),
  boundaryQuestions: (editor: string) =>
    api<BoundaryQuestion[]>(
      `/api/review/boundary-questions?${new URLSearchParams({ editor })}`,
    ),
  saveBoundaryAnswer: (
    questionId: number,
    body: { editor: string; answer: BoundaryAnswerValue; comment: string | null },
  ) =>
    localApi<BoundaryAnswer>(`/api/admin/review/boundary-questions/${questionId}/answer`, {
      method: "PUT",
      body,
    }),
};
