const fs = require('fs');
const path = require('path');

const androidRoot = path.resolve(__dirname, '..', 'android');
if (!fs.existsSync(androidRoot)) throw new Error('Android project was not generated.');

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

// Keep Android system bars visible and keep WebView content inside the safe area.
const mainActivity = walk(path.join(androidRoot, 'app', 'src', 'main', 'java'))
  .find(file => path.basename(file) === 'MainActivity.java');
if (!mainActivity) throw new Error('Capacitor MainActivity.java not found.');
let java = fs.readFileSync(mainActivity, 'utf8');
const imports = [
  'import android.graphics.Color;',
  'import android.os.Bundle;',
  'import android.view.View;',
  'import android.view.WindowManager;',
  'import androidx.core.view.WindowCompat;',
  'import androidx.core.view.WindowInsetsControllerCompat;'
];
for (const line of imports) {
  if (!java.includes(line)) java = java.replace('import com.getcapacitor.BridgeActivity;', 'import com.getcapacitor.BridgeActivity;\n' + line);
}
const activityClass = `public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        android.view.Window window = getWindow();
        WindowCompat.setDecorFitsSystemWindows(window, true);
        window.clearFlags(WindowManager.LayoutParams.FLAG_TRANSLUCENT_STATUS
                | WindowManager.LayoutParams.FLAG_TRANSLUCENT_NAVIGATION
                | WindowManager.LayoutParams.FLAG_FULLSCREEN
                | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS);
        window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
        window.setStatusBarColor(Color.rgb(13, 49, 87));
        window.setNavigationBarColor(Color.rgb(13, 49, 87));
        window.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_VISIBLE);
        WindowInsetsControllerCompat bars =
                new WindowInsetsControllerCompat(window, window.getDecorView());
        bars.setAppearanceLightStatusBars(false);
        bars.setAppearanceLightNavigationBars(false);
    }
}`;
// Capacitor's generated MainActivity is commonly a one-line empty class.
// Match that form as well as a multiline class.
const classPattern = /public\\s+class\\s+MainActivity\\s+extends\\s+BridgeActivity\\s*\\{[\\s\\S]*?\\}/;
if (!classPattern.test(java)) throw new Error('Could not locate generated MainActivity class.');
java = java.replace(classPattern, activityClass);
if (!java.includes('WindowCompat.setDecorFitsSystemWindows(window, true)')) {
  throw new Error('Could not apply standard Android system-bar layout to MainActivity.');
}
fs.writeFileSync(mainActivity, java);

// Avoid Android 15 forced edge-to-edge behavior while retaining compile SDK 35.
const variablesFile = path.join(androidRoot, 'variables.gradle');
if (!fs.existsSync(variablesFile)) throw new Error('Capacitor variables.gradle not found.');
let variables = fs.readFileSync(variablesFile, 'utf8');
if (!/targetSdkVersion\\s*=\\s*\\d+/.test(variables)) {
  throw new Error('Could not find targetSdkVersion in variables.gradle.');
}
variables = variables.replace(/targetSdkVersion\\s*=\\s*\\d+/, 'targetSdkVersion = 34');
fs.writeFileSync(variablesFile, variables);

const res = path.join(androidRoot, 'app', 'src', 'main', 'res');
const manifestPath = path.join(androidRoot, 'app', 'src', 'main', 'AndroidManifest.xml');
if (!fs.existsSync(manifestPath)) throw new Error('AndroidManifest.xml not found.');
let manifest = fs.readFileSync(manifestPath, 'utf8');
manifest = manifest.replace(/<application\\b([^>]*)>/, (full, attrs) => {
  const next = attrs.replace(/\\s+android:icon="[^"]*"/g, '').replace(/\\s+android:roundIcon="[^"]*"/g, '');
  return '<application' + next + ' android:icon="@mipmap/ic_launcher" android:roundIcon="@mipmap/ic_launcher_round">';
});
if (!manifest.includes('android:icon="@mipmap/ic_launcher"')) throw new Error('Could not set custom launcher icon.');
fs.writeFileSync(manifestPath, manifest);

// Remove generated PNG launcher icons to prevent the default scanner icon taking priority.
for (const file of walk(res)) {
  const parts = path.relative(res, file).split(path.sep);
  if (parts[0].startsWith('mipmap-') && /^ic_launcher(?:_round)?\\.png$/.test(parts.at(-1))) fs.unlinkSync(file);
}
const write = (relative, content) => {
  const file = path.join(res, relative);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
};
const foreground = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">
    <path android:fillColor="#FFFF9D22" android:pathData="M78,12 A13,13 0,1 0,78 38 A13,13 0,1 0,78 12"/>
    <path android:strokeColor="#FFFF9D22" android:strokeWidth="3.5" android:pathData="M78,5 L78,1 M78,49 L78,45 M60,25 L56,25 M100,25 L96,25 M65,12 L62,9 M94,41 L91,38 M91,12 L94,9 M62,41 L65,38"/>
    <path android:fillColor="#FFFFFFFF" android:pathData="M10,49 L48,20 L96,49 L91,55 L48,30 L15,56 Z"/>
    <path android:fillColor="#FF0878D1" android:pathData="M15,50 L48,27 L73,40 L43,61 L12,61 Z"/>
    <path android:strokeColor="#FFBDE7FF" android:strokeWidth="1.5" android:pathData="M25,43 L55,57 M36,35 L67,49 M22,51 L50,51 M33,43 L61,43"/>
    <path android:strokeColor="#FFFFFFFF" android:strokeWidth="3" android:pathData="M23,62 L23,84 M45,59 L45,84 M67,52 L67,84 M86,56 L86,84 M18,84 L92,84 M23,70 L86,70 M45,59 L86,59"/>
    <path android:fillColor="#FF0D3157" android:pathData="M27,57 A17,17 0,1 0,27 91 A17,17 0,1 0,27 57 M27,62 A12,12 0,1 1,27 86 A12,12 0,1 1,27 62"/>
    <path android:strokeColor="#FFFFFFFF" android:strokeWidth="2.6" android:pathData="M20,74 L25,79 L34,68"/>
    <path android:strokeColor="#FFFF9D22" android:strokeWidth="6" android:pathData="M39,88 L49,98"/>
</vector>`;
write('drawable/ic_launcher_foreground.xml', foreground);
write('values/ic_launcher_background.xml', `<?xml version="1.0" encoding="utf-8"?><resources><color name="ic_launcher_background">#0D3157</color></resources>`);
const adaptive = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@drawable/ic_launcher_foreground"/>
</adaptive-icon>`;
write('mipmap-anydpi-v26/ic_launcher.xml', adaptive);
write('mipmap-anydpi-v26/ic_launcher_round.xml', adaptive);
write('mipmap-anydpi/ic_launcher.xml', foreground);
write('mipmap-anydpi/ic_launcher_round.xml', foreground);
console.log('Android system bars and SolarSquare launcher icon configured.');
