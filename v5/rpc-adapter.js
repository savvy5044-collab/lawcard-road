
(() => {
    "use strict";

    const AUTH = window.LAWCARD_AUTH;

    if (!AUTH || !AUTH.client) {
        throw new Error("Supabase 인증 모듈 없음");
    }

    const client = AUTH.client;

    const ROUTES = {
        get_public_summary_v4: "lawcard_summary_v5",
        search_public_restaurants_v4: "lawcard_search_v5",
        get_public_map_v4: "lawcard_map_v5",
        get_public_detail_v4: "lawcard_detail_v5",
        plan_public_dinner_v4: "lawcard_planner_v5",
        get_public_regions_v4: "lawcard_regions_v5",
        get_public_organizations_v4: "lawcard_organizations_v5",
        get_public_insights_v4: "lawcard_insights_v5"
    };

    const PARAMETERS = {
        lawcard_summary_v5: [],
        lawcard_search_v5: [
            "p_keyword", "p_region", "p_district",
            "p_service_type", "p_category",
            "p_organization_key", "p_year_from",
            "p_year_to", "p_recent_only",
            "p_sort", "p_limit", "p_offset"
        ],
        lawcard_map_v5: [
            "p_south", "p_west", "p_north", "p_east",
            "p_service_type", "p_recent_only", "p_limit"
        ],
        lawcard_detail_v5: [
            "p_restaurant_uid"
        ],
        lawcard_planner_v5: [
            "p_people", "p_budget", "p_region",
            "p_district", "p_category",
            "p_recent_only", "p_limit", "p_offset"
        ],
        lawcard_regions_v5: [],
        lawcard_organizations_v5: [],
        lawcard_insights_v5: []
    };

    const cache = new Map();
    const metrics = [];
    const CACHE_TTL = 60000;
    const MAX_CACHE = 150;

    let generation = 0;

    function clearCache() {
        generation++;
        cache.clear();
        metrics.length = 0;
    }

    function abortCheck(signal) {
        if (signal?.aborted) {
            throw new DOMException(
                "Request aborted", "AbortError"
            );
        }
    }

    function normalizeParams(name, params) {
        const p = { ...(params || {}) };

        if (name === "lawcard_detail_v5") {
            p.p_restaurant_uid =
                p.p_restaurant_uid ??
                p.p_uid ??
                p.restaurant_uid;
        }

        const allowed = PARAMETERS[name];

        if (!allowed) {
            throw new Error("허용되지 않은 RPC: " + name);
        }

        const result = {};

        for (const key of allowed) {
            let value = p[key];

            if (
                value === undefined ||
                value === null ||
                value === ""
            ) continue;

            if (
                key === "p_organization_key" &&
                value === "ALL"
            ) continue;

            if ([
                "p_year_from", "p_year_to",
                "p_people", "p_budget",
                "p_limit", "p_offset"
            ].includes(key)) {
                value = Number(value);

                if (!Number.isInteger(value)) {
                    throw new Error(
                        "잘못된 정수 조건: " + key
                    );
                }
            }

            if ([
                "p_south", "p_west",
                "p_north", "p_east"
            ].includes(key)) {
                value = Number(value);

                if (!Number.isFinite(value)) {
                    throw new Error(
                        "잘못된 지도 좌표: " + key
                    );
                }
            }

            result[key] = value;
        }

        return result;
    }

    function normalizeRow(row) {
        return {
            ...row,
            region: row.region ?? row.province,
            province: row.province ?? row.region,
            category_main:
                row.category_main ?? row.category,
            lat: row.lat ?? row.latitude,
            lon: row.lon ?? row.longitude,
            recent_payments:
                row.recent_payments ??
                row.recent_payment_count,
            estimated_price_per_person:
                row.estimated_price_per_person ??
                row.median_price_per_person ??
                null
        };
    }

    function normalizeResponse(name, data) {


        // V5-37: explicit response contracts

        function requireRows(value, keys) {

            if (Array.isArray(value)) {
                return value;
            }

            for (const key of keys) {
                if (Array.isArray(value?.[key])) {
                    return value[key];
                }
            }

            throw new Error(
                "서버 응답 형식 오류: " + name
                + " / fields: "
                + Object.keys(value || {}).join(", ")
            );
        }

        if (
            name === "lawcard_search_v5" ||
            name === "lawcard_planner_v5"
        ) {

            const rows = requireRows(data, ["rows"]);

            const total = Number(
                data?.total_results ??
                data?.total_count ??
                rows[0]?.total_results ??
                rows[0]?.total_count ??
                (Array.isArray(data) ? rows.length : NaN)
            );

            if (!Number.isFinite(total) || total < 0) {
                throw new Error(
                    "전체 검색 결과 수를 확인할 수 없습니다."
                );
            }

            return {
                rows: rows.map(normalizeRow),
                total_results: total
            };
        }

        if (name === "lawcard_regions_v5") {

            return requireRows(
                data,
                ["rows", "regions", "items"]
            ).map(normalizeRow);
        }

        if (name === "lawcard_organizations_v5") {

            return requireRows(
                data,
                ["rows", "organizations", "items"]
            ).map(normalizeRow);
        }


        // V5_MAP_RESPONSE_COMPATIBILITY
        if (name === "lawcard_map_v5") {
            const rows = Array.isArray(data?.rows)
                ? data.rows
                : Array.isArray(data)
                    ? data
                    : [];

            const total = Number(
                data?.total_results ?? rows.length
            );

            return rows.map(row => ({
                ...normalizeRow(row),
                total_results: total,
                marker_level: ({
                    red: 4,
                    orange: 3,
                    green: 2,
                    gray: 1
                })[row.marker_level] || 1
            }));
        }

        if (name === "lawcard_detail_v5") {
            if (!data?.found) return data;

            return {
                ...normalizeRow(data),
                store_details: data.store_details || {},
                menus: data.menus || [],
                menu_descriptions:
                    data.menu_descriptions || [],
                external_links:
                    data.external_links || {},
                organizations:
                    data.organizations || [],
                organization_years:
                    data.organization_years || [],
                yearly_history:
                    data.yearly_history || [],
                group_history:
                    data.group_history || {}
            };
        }

        if (Array.isArray(data?.rows)) {
            return {
                ...data,
                rows: data.rows.map(normalizeRow)
            };
        }

        return data;
    }

    async function rpc(oldName, params = {}, signal) {
        abortCheck(signal);

        const name = ROUTES[oldName] || oldName;
        const args = normalizeParams(name, params);
        const key = JSON.stringify([name, args]);
        const started = performance.now();
        const requestGeneration = generation;

        const cached = cache.get(key);

        if (
            cached &&
            Date.now() - cached.time < CACHE_TTL
        ) {
            metrics.push({
                rpc: name,
                elapsed_ms: performance.now() - started,
                cached: true
            });

            if (metrics.length > 200) metrics.shift();

            return JSON.parse(JSON.stringify(cached.data));
        }

        let request = client.rpc(name, args);

        if (
            signal &&
            typeof request.abortSignal === "function"
        ) {
            request = request.abortSignal(signal);
        }

        const { data, error } = await request;

        abortCheck(signal);

        if (generation !== requestGeneration) {
            throw new DOMException(
                "Session changed", "AbortError"
            );
        }

        if (error) {
            console.error("[V5 RPC]", name, error);
            throw error;
        }

        const result = normalizeResponse(name, data);

        if (cache.size >= MAX_CACHE) {
            cache.delete(cache.keys().next().value);
        }

        cache.set(key, {
            time: Date.now(),
            data: JSON.parse(JSON.stringify(result))
        });

        const metric = {
            rpc: name,
            elapsed_ms: Math.round(
                performance.now() - started
            ),
            cached: false,
            rows: Array.isArray(result?.rows)
                ? result.rows.length
                : Array.isArray(result)
                    ? result.length
                    : null,
            response_bytes: new Blob([
                JSON.stringify(result)
            ]).size
        };

        metrics.push(metric);

        if (metrics.length > 200) metrics.shift();

        console.info("[V5 RPC]", metric);

        return result;
    }

    client.auth.onAuthStateChange((event) => {
        if (
            event === "SIGNED_OUT" ||
            event === "SIGNED_IN" ||
            event === "USER_UPDATED"
        ) {
            clearCache();
        }
    });

    window.LAWCARD_RPC = {
        rpc,
        clearCache,
        getMetrics: () => metrics.map(m => ({ ...m })),
        version: "V5_SERVER_RPC"
    };

})();
