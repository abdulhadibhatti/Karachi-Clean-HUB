import type { AreaMetric, Complaint, DeterministicAnalytics } from "./types";

function effectiveCategory(c: Complaint): string {
  return c.official_category ?? c.ai_analysis?.suggested_category ?? c.user_selected_category ?? "Unclassified";
}

function effectiveUrgency(c: Complaint): string {
  return c.official_urgency ?? c.ai_analysis?.urgency_level ?? "Unspecified";
}

function normalizeLandmark(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

export function computeDeterministicAnalytics(
  complaints: Complaint[],
  windowDays?: number
): DeterministicAnalytics {
  const now = new Date();
  const cutoff = windowDays
    ? new Date(now.getTime() - windowDays * 24 * 60 * 60 * 1000)
    : null;

  const filtered = cutoff
    ? complaints.filter((c) => new Date(c.created_at) >= cutoff)
    : complaints;

  const categoryMap = new Map<string, number>();
  const urgencyMap = new Map<string, number>();
  const statusMap = new Map<string, number>();
  const areaBucket = new Map<
    string,
    {
      district: string;
      total: number;
      open: number;
      high: number;
      resolved: number;
      categories: Map<string, number>;
      locations: Map<string, { raw: string; count: number; latest: string }>;
    }
  >();
  const dailyMap = new Map<string, number>();

  let openComplaints = 0;
  let resolvedComplaints = 0;
  let pendingReviewComplaints = 0;
  let sampleRecordCount = 0;

  for (const c of filtered) {
    if (c.is_sample) sampleRecordCount++;
    if (c.status === "resolved") resolvedComplaints++;
    else if (c.status !== "rejected") openComplaints++;
    if (c.status === "pending_review") pendingReviewComplaints++;

    const cat = effectiveCategory(c);
    categoryMap.set(cat, (categoryMap.get(cat) ?? 0) + 1);

    const urg = effectiveUrgency(c);
    urgencyMap.set(urg, (urgencyMap.get(urg) ?? 0) + 1);

    statusMap.set(c.status, (statusMap.get(c.status) ?? 0) + 1);

    const dayKey = new Date(c.created_at).toISOString().slice(0, 10);
    dailyMap.set(dayKey, (dailyMap.get(dayKey) ?? 0) + 1);

    if (!areaBucket.has(c.area)) {
      areaBucket.set(c.area, {
        district: c.district,
        total: 0,
        open: 0,
        high: 0,
        resolved: 0,
        categories: new Map(),
        locations: new Map(),
      });
    }

    const bucket = areaBucket.get(c.area)!;
    bucket.total++;
    if (c.status === "resolved") bucket.resolved++;
    else if (c.status !== "rejected") bucket.open++;
    if (urg === "High") bucket.high++;
    bucket.categories.set(cat, (bucket.categories.get(cat) ?? 0) + 1);

    const locKey = normalizeLandmark(c.landmark);
    const existingLoc = bucket.locations.get(locKey);
    if (!existingLoc) {
      bucket.locations.set(locKey, { raw: c.landmark.trim(), count: 1, latest: c.created_at });
    } else {
      existingLoc.count++;
      if (new Date(c.created_at) > new Date(existingLoc.latest)) {
        existingLoc.latest = c.created_at;
      }
    }
  }

  const repeatedLocations: { area: string; location: string; count: number; latestDate: string }[] = [];
  const areaMetrics: AreaMetric[] = [];

  for (const [area, bucket] of areaBucket.entries()) {
    const repeats: string[] = [];
    for (const loc of bucket.locations.values()) {
      if (loc.count >= 2) {
        repeats.push(`${loc.raw} (${loc.count}x)`);
        repeatedLocations.push({
          area,
          location: loc.raw,
          count: loc.count,
          latestDate: loc.latest,
        });
      }
    }

    let topCategory = "Mixed Waste";
    let maxCatCount = 0;
    for (const [cat, cnt] of bucket.categories.entries()) {
      if (cnt > maxCatCount) {
        maxCatCount = cnt;
        topCategory = cat;
      }
    }

    // Transparent, deterministic priority scoring from actual counts only
    const priorityScore = bucket.open * 3 + bucket.high * 4 + repeats.length * 5 + bucket.total;
    const riskLevel: AreaMetric["riskLevel"] =
      priorityScore >= 18 ? "Critical" : priorityScore >= 11 ? "High" : priorityScore >= 6 ? "Moderate" : "Low";

    areaMetrics.push({
      area,
      district: bucket.district,
      totalComplaints: bucket.total,
      openComplaints: bucket.open,
      highUrgencyCount: bucket.high,
      resolvedCount: bucket.resolved,
      repeatLocations: repeats,
      topCategory,
      riskLevel,
      priorityScore,
    });
  }

  areaMetrics.sort((a, b) => b.priorityScore - a.priorityScore || b.totalComplaints - a.totalComplaints);
  repeatedLocations.sort((a, b) => b.count - a.count || b.latestDate.localeCompare(a.latestDate));

  const categoryCounts = Array.from(categoryMap.entries())
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count);

  const urgencyCounts = Array.from(urgencyMap.entries()).map(([urgency, count]) => ({ urgency, count }));
  const statusCounts = Array.from(statusMap.entries()).map(([status, count]) => ({ status, count }));
  const dailyTrend = Array.from(dailyMap.entries())
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const timestamps = filtered.map((c) => new Date(c.created_at).getTime());
  const periodStart = cutoff
    ? cutoff.toISOString()
    : timestamps.length
      ? new Date(Math.min(...timestamps)).toISOString()
      : now.toISOString();

  return {
    totalComplaints: filtered.length,
    openComplaints,
    resolvedComplaints,
    pendingReviewComplaints,
    sampleRecordCount,
    realRecordCount: filtered.length - sampleRecordCount,
    categoryCounts,
    urgencyCounts,
    statusCounts,
    areaMetrics,
    repeatedLocations,
    dailyTrend,
    periodStart,
    periodEnd: now.toISOString(),
  };
}
