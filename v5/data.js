
(function () {
    "use strict";

    const client = window.LAWCARD_AUTH.client;

    const TABLE_KEYS = Object.freeze({
        data_sources_v5: "source_uid",
        restaurants_v5: "restaurant_uid",
        restaurant_stats_v5: "restaurant_uid",
        restaurant_org_stats_v5: "stat_uid",
        restaurant_org_year_stats_v5: "stat_uid",
        restaurant_year_stats_v5: "stat_uid",
        restaurant_group_stats_v5: "stat_uid"
    });

    async function readAll(table, filters = {}) {

        if (!Object.hasOwn(TABLE_KEYS, table)) {
            throw new Error(
                "허용되지 않은 데이터 조회입니다."
            );
        }

        const pageSize =
            window.LAWCARD_CONFIG.PAGE_SIZE || 500;

        const rows = [];

        let offset = 0;

        while (true) {

            let query = client
                .from(table)
                .select("*")
                .order(TABLE_KEYS[table])
                .range(
                    offset,
                    offset + pageSize - 1
                );

            for (
                const [key, value]
                of Object.entries(filters)
            ) {

                if (
                    value !== null &&
                    value !== undefined &&
                    value !== ""
                ) {
                    query = query.eq(key, value);
                }
            }

            const { data, error } = await query;

            if (error) throw error;

            rows.push(...data);

            if (data.length < pageSize) {
                break;
            }

            offset += pageSize;
        }

        return rows;
    }

    function normalizeRestaurant(row) {

        return {
            ...row,

            restaurant_uid: row.restaurant_uid,

            restaurant_name: row.restaurant_name,

            region: row.province,

            district: row.district,

            lat: row.latitude,

            lon: row.longitude,

            category_main: row.category,

            estimated_price_per_person:
                row.median_price_per_person ?? null,

            recent_payments:
                row.recent_payment_count ?? 0,

            first_payment_year:
                row.first_payment_date
                ? String(row.first_payment_date)
                    .slice(0, 4)
                : null,

            last_payment_year:
                row.last_payment_date
                ? String(row.last_payment_date)
                    .slice(0, 4)
                : null
        };
    }

    async function getRestaurants(filters = {}) {

        const rows = await readAll(
            "restaurant_stats_v5",
            filters
        );

        return rows.map(normalizeRestaurant);
    }

    async function getRestaurantDetail(uid) {

        const filters = {
            restaurant_uid: uid
        };

        const [
            overall,
            organizations,
            organizationYears,
            years,
            groups
        ] = await Promise.all([

            readAll(
                "restaurant_stats_v5",
                filters
            ),

            readAll(
                "restaurant_org_stats_v5",
                filters
            ),

            readAll(
                "restaurant_org_year_stats_v5",
                filters
            ),

            readAll(
                "restaurant_year_stats_v5",
                filters
            ),

            readAll(
                "restaurant_group_stats_v5",
                filters
            )
        ]);

        if (!overall.length) {
            throw new Error(
                "식당 정보를 찾을 수 없습니다."
            );
        }

        return {
            restaurant:
                normalizeRestaurant(overall[0]),

            organizations,

            organization_years:
                organizationYears,

            yearly_history: years,

            group_history: groups
        };
    }

    async function getSources() {
        return readAll("data_sources_v5");
    }

    window.LAWCARD_DATA = Object.freeze({
        readAll,
        normalizeRestaurant,
        getRestaurants,
        getRestaurantDetail,
        getSources
    });

})();
