
(function () {
    "use strict";

    let started = false;
    let checking = false;

    function root() {
        return document.getElementById("auth-root");
    }

    function protectedRoot() {
        return document.getElementById(
            "protected-root"
        );
    }

    function showLogin(message = "") {

        protectedRoot().hidden = true;

        const el = root();
        el.hidden = false;

        el.innerHTML = `
            <main class="auth-shell">
                <section class="auth-card">
                    <div class="auth-brand">
                        법카로드.
                    </div>

                    <h1>
                        좋은 식당을 찾는<br>
                        새로운 기준.
                    </h1>

                    <p class="auth-description">
                        공공기관 업무추진비 기반<br>
                        개인용 식당 탐색 서비스
                    </p>

                    <form id="login-form">

                        <label class="auth-field">
                            <span>이메일</span>
                            <input
                                id="login-email"
                                type="email"
                                autocomplete="username"
                                required
                            >
                        </label>

                        <label class="auth-field">
                            <span>비밀번호</span>
                            <input
                                id="login-password"
                                type="password"
                                autocomplete="current-password"
                                required
                            >
                        </label>

                        <button
                            class="auth-submit"
                            type="submit"
                        >
                            로그인
                        </button>

                        <p
                            id="login-message"
                            class="auth-message"
                            role="alert"
                        ></p>

                    </form>

                    <div class="auth-footer">
                        PRIVATE SERVICE · V5<br>
                        등록된 관리자 계정만
                        이용할 수 있습니다.
                    </div>
                </section>
            </main>
        `;

        document.getElementById(
            "login-message"
        ).textContent = message;

        document.getElementById(
            "login-form"
        ).addEventListener(
            "submit",
            handleLogin
        );
    }

    async function handleLogin(event) {

        event.preventDefault();

        if (checking) return;

        checking = true;

        const form = event.currentTarget;
        const button = form.querySelector(
            'button[type="submit"]'
        );

        const message = document.getElementById(
            "login-message"
        );

        const passwordInput =
            document.getElementById(
                "login-password"
            );

        button.disabled = true;
        button.textContent = "로그인 중…";
        message.textContent = "";

        try {

            await window.LAWCARD_AUTH.login(
                document.getElementById(
                    "login-email"
                ).value,
                passwordInput.value
            );

            passwordInput.value = "";

            await startProtectedApp();

        } catch (error) {

            passwordInput.value = "";

            message.textContent =
                "로그인에 실패했습니다. "
                + "계정 정보와 접근 권한을 확인해주세요.";

        } finally {

            checking = false;
            button.disabled = false;
            button.textContent = "로그인";
        }
    }

    async function startProtectedApp() {

        if (started) return;

        if (
            !(await window.LAWCARD_AUTH.verifyAccess())
        ) {
            showLogin("서비스 접근 권한이 없습니다.");
            return;
        }

        started = true;

        root().replaceChildren();
        root().hidden = true;

        protectedRoot().hidden = false;

        const bar = document.createElement("div");

        bar.className = "private-session-bar";

        const label = document.createElement("span");
        label.textContent = "개인용 서비스 · V5";

        const button = document.createElement("button");
        button.textContent = "로그아웃";

        button.addEventListener("click", async () => {

            button.disabled = true;

            try {

                await window.LAWCARD_AUTH.logout();

                location.reload();

            } catch (error) {

                button.disabled = false;
                alert("로그아웃에 실패했습니다.");
            }
        });

        bar.append(label, button);
        protectedRoot().prepend(bar);


        const script = document.createElement("script");

        script.src = "app.js?v=b31f614cf3f1";

        script.onerror = () => {
            const app = document.getElementById("app");
            if (app) {
                app.textContent =
                    "화면 로드 실패. 새로고침해주세요.";
            }
        };

        document.body.append(script);
    }

    async function initialize() {

        try {

            const session =
                await window.LAWCARD_AUTH.getSession();

            if (
                session &&
                await window.LAWCARD_AUTH.verifyAccess()
            ) {

                await startProtectedApp();

            } else {

                if (session) {
                    await window.LAWCARD_AUTH.logout();
                }

                showLogin();
            }

        } catch (error) {

            showLogin(
                "서버 연결을 확인한 뒤 다시 시도해주세요."
            );
        }
    }

    window.LAWCARD_AUTH.onAuthChange(
        (event) => {

            if (
                event === "SIGNED_OUT" &&
                started
            ) {
                protectedRoot().hidden = true;
                protectedRoot().replaceChildren();
                location.reload();
            }
        }
    );

    initialize();

})();
