
(function () {
    "use strict";

    const config = window.LAWCARD_CONFIG;

    if (!config || !window.supabase) {
        throw new Error(
            "Supabase 초기화 파일이 필요합니다."
        );
    }

    const client = window.supabase.createClient(
        config.SUPABASE_URL,
        config.SUPABASE_PUBLIC_KEY,
        {
            auth: {
                persistSession: true,
                autoRefreshToken: true,
                detectSessionInUrl: false,
                storageKey: "lawcard-v5-auth"
            }
        }
    );

    async function getSession() {
        const { data, error } =
            await client.auth.getSession();

        if (error) throw error;

        return data.session;
    }

    async function verifyAccess() {

        const { data, error } =
            await client.auth.getUser();

        if (error || !data.user) {
            return false;
        }

        const result = await client
            .from("restaurants_v5")
            .select("restaurant_uid")
            .limit(1);

        return !result.error
            && Array.isArray(result.data)
            && result.data.length > 0;
    }

    async function login(email, password) {

        const { data, error } =
            await client.auth.signInWithPassword({
                email: email.trim(),
                password
            });

        if (error) {
            throw new Error(
                "이메일 또는 비밀번호를 확인해주세요."
            );
        }

        if (!(await verifyAccess())) {

            await client.auth.signOut();

            throw new Error(
                "서비스 이용 권한이 없습니다."
            );
        }

        return data.user;
    }

    async function logout() {

        const { error } =
            await client.auth.signOut();

        if (error) throw error;
    }

    function onAuthChange(callback) {

        return client.auth.onAuthStateChange(
            (event, session) => {
                callback(event, session);
            }
        );
    }

    window.LAWCARD_AUTH = Object.freeze({
        client,
        getSession,
        verifyAccess,
        login,
        logout,
        onAuthChange
    });

})();
