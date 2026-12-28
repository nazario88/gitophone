<?php
/**
 * Relais d'autorisation de Git de Barbarie.
 *
 * GitHub n'accepte d'échanger un code contre un jeton que depuis un serveur. Ce fichier ne fait que ça :
 * il transmet le jeton à la page qui l'a demandé, puis le révoque sur demande. Il n'écrit ni jeton, ni pseudo,
 * ni journal. Le seul fichier créé est config.php, une fois, à l'installation.
 *
 *   ?a=setup&key=…  crée la GitHub App en un clic (inactif dès que config.php existe)
 *   ?a=login        ouvre l'autorisation GitHub
 *   ?a=callback     retour de GitHub, remet le jeton à la page
 *   ?a=revoke       POST, coupe l'accès
 */
declare(strict_types=1);

const SITE = 'https://nazario88.github.io';
const SITE_URL = SITE . '/git-de-barbarie/';
// Empreinte SHA-256 de la clé d'installation
const SETUP_HASH = '80fc0e75a11198a0c8108615d41c708455ff99988cbbb1810e11ce9891753514';

$site = getenv('GDB_SITE') ?: SITE;
$web = getenv('GDB_WEB') ?: 'https://github.com';
$api = getenv('GDB_API') ?: 'https://api.github.com';
$file = getenv('GDB_CONFIG') ?: __DIR__ . '/config.php';
$local = (bool) getenv('GDB_WEB');
$self = getenv('GDB_SELF') ?: 'https://' . $_SERVER['HTTP_HOST'] . strtok($_SERVER['REQUEST_URI'], '?');
$config = is_file($file) ? require $file : null;

header('Cache-Control: no-store');
header('Referrer-Policy: no-referrer');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex');

function call(string $method, string $url, array $headers = [], ?array $body = null, ?string $basic = null): array
{
    $c = curl_init($url);
    curl_setopt_array($c, [
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 15,
        CURLOPT_HTTPHEADER => array_merge(['Accept: application/json', 'Content-Type: application/json', 'User-Agent: git-de-barbarie'], $headers),
    ]);
    if ($body !== null) curl_setopt($c, CURLOPT_POSTFIELDS, json_encode($body));
    if ($basic !== null) curl_setopt($c, CURLOPT_USERPWD, $basic);
    $out = curl_exec($c);
    $code = (int) curl_getinfo($c, CURLINFO_RESPONSE_CODE);
    return [$code, is_string($out) ? (json_decode($out, true) ?: []) : []];
}

function page(string $title, string $html, string $script = ''): never
{
    $nonce = base64_encode(random_bytes(16));
    header('Content-Type: text/html; charset=utf-8');
    header("Content-Security-Policy: default-src 'none'; style-src 'nonce-$nonce'; script-src 'nonce-$nonce'; frame-ancestors 'none'; base-uri 'none'");
    echo "<!doctype html><html lang=\"fr\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width\"><title>$title</title>",
        "<style nonce=\"$nonce\">body{margin:0;min-height:100vh;display:grid;place-content:center;justify-items:center;gap:12px;padding:24px;background:#0f1218;color:#e8ebf2;font:16px/1.5 system-ui,sans-serif;text-align:center}h1{font-size:20px;margin:0}p{margin:0;max-width:40ch;color:#a9b1c2}button{font:600 16px system-ui;padding:12px 20px;border:0;border-radius:8px;cursor:pointer}</style>",
        "<h1>$title</h1>$html", $script ? "<script nonce=\"$nonce\">$script</script>" : '', '</html>';
    exit;
}

/** Remet un message à la page qui a ouvert la popup, et à elle seule. */
function hand(array $message, string $site): never
{
    $json = json_encode(['source' => 'git-de-barbarie'] + $message, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT);
    $to = json_encode($site);
    page('Retour à Git de Barbarie', '<p>Tu peux fermer cette fenêtre.</p>', "if(window.opener)window.opener.postMessage($json,$to);window.close();");
}

function newState(bool $local): string
{
    $state = bin2hex(random_bytes(16));
    setcookie($local ? 'gdb' : '__Host-gdb', $state, ['expires' => time() + 900, 'path' => '/', 'secure' => !$local, 'httponly' => true, 'samesite' => 'Lax']);
    return $state;
}

function goodState(bool $local): bool
{
    $known = $_COOKIE[$local ? 'gdb' : '__Host-gdb'] ?? '';
    return $known !== '' && is_string($_GET['state'] ?? null) && hash_equals($known, $_GET['state']);
}

$action = $_GET['a'] ?? '';

// ---- Installation, une seule fois ----

if ($action === 'setup' || $action === 'created') {
    if ($config) { http_response_code(410); page('Déjà installé', '<p>Pour recommencer, supprime config.php sur le serveur.</p>'); }
    if ($action === 'setup') {
        if (!is_string($_GET['key'] ?? null) || !hash_equals(SETUP_HASH, hash('sha256', $_GET['key']))) { http_response_code(403); page('Clé refusée', '<p>Vérifie le lien d\'installation.</p>'); }
        $state = newState($local);
        $manifest = htmlspecialchars(json_encode([
            'name' => 'Git de Barbarie',
            'url' => SITE_URL,
            'description' => 'Ton année de commits en musique. Lecture seule, rien n\'est conservé.',
            'public' => true,
            'redirect_url' => "$self?a=created",
            'callback_urls' => ["$self?a=callback"],
            'request_oauth_on_install' => true,
            'hook_attributes' => ['url' => $self, 'active' => false],
            'default_permissions' => ['contents' => 'read', 'metadata' => 'read'],
        ], JSON_UNESCAPED_SLASHES), ENT_QUOTES);
        page('Créer la GitHub App', "<p>GitHub va te demander de confirmer le nom. Permissions demandées : lecture seule.</p><form method=\"post\" action=\"$web/settings/apps/new?state=$state\"><input type=\"hidden\" name=\"manifest\" value=\"$manifest\"><button>Continuer sur GitHub</button></form>");
    }
    $code = $_GET['code'] ?? '';
    if (!goodState($local) || !is_string($code) || !preg_match('/^[\w-]{8,80}$/', $code)) { http_response_code(400); page('Lien expiré', '<p>Relance l\'installation depuis le début.</p>'); }
    [$status, $app] = call('POST', "$api/app-manifests/$code/conversions");
    if ($status !== 201 || empty($app['client_secret'])) { http_response_code(502); page('GitHub a refusé', '<p>Relance l\'installation depuis le début.</p>'); }
    $keep = ['client_id' => $app['client_id'], 'client_secret' => $app['client_secret'], 'slug' => $app['slug']];
    if (file_put_contents($file, '<?php return ' . var_export($keep, true) . ';', LOCK_EX) === false) { http_response_code(500); page('Écriture impossible', '<p>Le dossier du relais doit être accessible en écriture.</p>'); }
    @chmod($file, 0600);
    page('C\'est prêt', '<p>Le bouton « Connecter GitHub » fonctionne maintenant sur le site.</p>');
}

if ($action === 'ready') {
    header("Access-Control-Allow-Origin: $site");
    header('Content-Type: application/json');
    exit(json_encode(['ready' => (bool) $config]));
}

if (!$config) { http_response_code(503); page('Bientôt disponible', '<p>La connexion à GitHub n\'est pas encore activée.</p>'); }

// ---- Autorisation ----

if ($action === 'login') {
    $query = http_build_query(['client_id' => $config['client_id'], 'state' => newState($local), 'redirect_uri' => "$self?a=callback"]);
    header("Location: $web/login/oauth/authorize?$query", true, 302);
    exit;
}

if ($action === 'callback') {
    if (isset($_GET['error'])) hand(['error' => 'denied'], $site);
    $code = $_GET['code'] ?? '';
    if (!goodState($local) || !is_string($code) || $code === '') hand(['error' => 'expired'], $site);
    [, $reply] = call('POST', "$web/login/oauth/access_token", [], ['client_id' => $config['client_id'], 'client_secret' => $config['client_secret'], 'code' => $code]);
    $token = $reply['access_token'] ?? '';
    if ($token === '') hand(['error' => 'expired'], $site);
    // Première visite : il reste à choisir les dépôts
    [$status, $list] = call('GET', "$api/user/installations?per_page=1", ["Authorization: Bearer $token"]);
    if ($status === 200 && ($list['total_count'] ?? 0) === 0) {
        call('DELETE', "$api/applications/{$config['client_id']}/token", [], ['access_token' => $token], $config['client_id'] . ':' . $config['client_secret']);
        header("Location: $web/apps/{$config['slug']}/installations/new?state=" . newState($local), true, 302);
        exit;
    }
    hand(['token' => $token], $site);
}

if ($action === 'revoke') {
    header("Access-Control-Allow-Origin: $site");
    header('Access-Control-Allow-Headers: Content-Type');
    header('Vary: Origin');
    if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }
    $token = json_decode(file_get_contents('php://input', false, null, 0, 1000) ?: '', true)['token'] ?? '';
    if ($_SERVER['REQUEST_METHOD'] !== 'POST' || ($_SERVER['HTTP_ORIGIN'] ?? '') !== $site || !is_string($token) || $token === '') { http_response_code(400); exit; }
    [$status] = call('DELETE', "$api/applications/{$config['client_id']}/token", [], ['access_token' => $token], $config['client_id'] . ':' . $config['client_secret']);
    http_response_code($status === 204 ? 204 : 502);
    exit;
}

header('Location: ' . SITE_URL, true, 302);
