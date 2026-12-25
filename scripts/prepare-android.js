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
const classPattern = /public\s+class\s+MainActivity\s+extends\s+BridgeActivity\s*\{[\s\S]*?\}/;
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
if (!/targetSdkVersion\s*=\s*\d+/.test(variables)) {
  throw new Error('Could not find targetSdkVersion in variables.gradle.');
}
variables = variables.replace(/targetSdkVersion\s*=\s*\d+/, 'targetSdkVersion = 34');
fs.writeFileSync(variablesFile, variables);

const res = path.join(androidRoot, 'app', 'src', 'main', 'res');
const manifestPath = path.join(androidRoot, 'app', 'src', 'main', 'AndroidManifest.xml');
const pwaIcon = path.resolve(__dirname, '..', 'icon-512.png');
if (!fs.existsSync(manifestPath)) throw new Error('AndroidManifest.xml not found.');
if (!fs.existsSync(pwaIcon)) throw new Error('PWA icon-512.png not found.');
let manifest = fs.readFileSync(manifestPath, 'utf8');
manifest = manifest.replace(/<application\b([^>]*)>/, (full, attrs) => {
  const next = attrs.replace(/\s+android:icon="[^"]*"/g, '').replace(/\s+android:roundIcon="[^"]*"/g, '');
  return '<application' + next + ' android:icon="@mipmap/ic_launcher">';
});
if (!manifest.includes('android:icon="@mipmap/ic_launcher"')) throw new Error('Could not set PWA launcher icon.');
fs.writeFileSync(manifestPath, manifest);

// Use the exact PWA 512px PNG as the Android launcher icon. No adaptive/default Android robot icon.
for (const file of walk(res)) {
  const parts = path.relative(res, file).split(path.sep);
  if (parts[0].startsWith('mipmap-') && /^ic_launcher(?:_round)?\.(png|xml)$/.test(parts.at(-1))) fs.unlinkSync(file);
}
for (const density of ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']) {
  const dir = path.join(res, 'mipmap-' + density);
  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(pwaIcon, path.join(dir, 'ic_launcher.png'));
}
console.log('Android system bars and SolarSquare launcher icon configured.');
