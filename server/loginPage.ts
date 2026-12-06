const messages = {
    invalid: 'Неверный логин или пароль.',
    limited: 'Слишком много попыток. Попробуйте позже.',
} as const;

export const loginPage = (error?: keyof typeof messages): string => `<!doctype html>
<html lang="ru">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#111522">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-title" content="Мой дом">
    <link rel="manifest" href="/manifest.webmanifest">
    <link rel="apple-touch-icon" href="/home-icon.png">
    <link rel="stylesheet" href="/login.css">
    <title>Вход · Мой дом</title>
</head>
<body>
    <main>
        <img src="/home-icon.png" width="56" height="56" alt="">
        <h1>Мой дом</h1>
        <form action="/login" method="post">
            <label>Логин<input name="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="128" required></label>
            <label>Пароль<input name="password" type="password" autocomplete="current-password" maxlength="512" required></label>
            ${error ? `<p class="error" role="alert">${messages[error]}</p>` : ''}
            <button type="submit">Войти</button>
            <p>На этом устройстве вход сохранится на 90 дней.</p>
        </form>
    </main>
</body>
</html>`;
