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

// Keep the Android app below the system status bar instead of drawing behind it.
const mainActivity = walk(path.join(androidRoot, 'app', 'src', 'main', 'java'))
  .find(file => path.basename(file) === 'MainActivity.java');
if (!mainActivity) throw new Error('Capacitor MainActivity.java not found.');
let java = fs.readFileSync(mainActivity, 'utf8');
if (!java.includes('WindowCompat.setDecorFitsSystemWindows')) {
  java = java.replace(
    /import com\.getcapacitor\.BridgeActivity;/,
    'import com.getcapacitor.BridgeActivity;\nimport android.graphics.Color;\nimport android.os.Bundle;\nimport androidx.core.view.ViewCompat;\nimport androidx.core.view.WindowCompat;\nimport androidx.core.view.WindowInsetsCompat;'
  );
  java = java.replace(
    /public class MainActivity extends BridgeActivity\s*\{/,
    'public class MainActivity extends BridgeActivity {\n    @Override\n    protected void onCreate(Bundle savedInstanceState) {\n        super.onCreate(savedInstanceState);\n        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);\n        getWindow().setStatusBarColor(Color.rgb(13, 49, 87));\n        getWindow().getDecorView().setSystemUiVisibility(0);\n        ViewCompat.setOnApplyWindowInsetsListener(findViewById(android.R.id.content), (view, windowInsets) -> {\n            androidx.core.graphics.Insets systemBars = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars());\n            view.setPadding(systemBars.left, systemBars.top, systemBars.right, systemBars.bottom);\n            return windowInsets;\n        });\n        ViewCompat.requestApplyInsets(findViewById(android.R.id.content));\n    }'
  );
  fs.writeFileSync(mainActivity, java);
}

const res = path.join(androidRoot, 'app', 'src', 'main', 'res');
const write = (relative, content) => {
  const file = path.join(res, relative);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
};

// SolarSquare-specific adaptive launcher icon: sun + solar panel, not the scanner icon.
write('drawable/ic_launcher_foreground.xml', `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp"
    android:viewportWidth="108" android:viewportHeight="108">
    <!-- Sun -->
    <path android:fillColor="#FFFF9D22" android:pathData="M78,12 A13,13 0,1 0,78 38 A13,13 0,1 0,78 12"/>
    <path android:strokeColor="#FFFF9D22" android:strokeWidth="3.5" android:strokeLineCap="round"
        android:pathData="M78,5 L78,1 M78,49 L78,45 M60,25 L56,25 M100,25 L96,25 M65,12 L62,9 M94,41 L91,38 M91,12 L94,9 M62,41 L65,38"/>
    <!-- Solar roof and blue photovoltaic cells -->
    <path android:fillColor="#FFFFFFFF" android:pathData="M10,49 L48,20 L96,49 L91,55 L48,30 L15,56 Z"/>
    <path android:fillColor="#FF0878D1" android:pathData="M15,50 L48,27 L73,40 L43,61 L12,61 Z"/>
    <path android:strokeColor="#FFBDE7FF" android:strokeWidth="1.5" android:pathData="M25,43 L55,57 M36,35 L67,49 M22,51 L50,51 M33,43 L61,43"/>
    <!-- Steel mounting structure -->
    <path android:strokeColor="#FFFFFFFF" android:strokeWidth="3" android:strokeLineCap="round" android:strokeLineJoin="round"
        android:pathData="M23,62 L23,84 M45,59 L45,84 M67,52 L67,84 M86,56 L86,84 M18,84 L92,84 M23,70 L86,70 M45,59 L86,59"/>
    <!-- QC inspection magnifier -->
    <path android:fillColor="#FF0D3157" android:pathData="M27,57 A17,17 0,1 0,27 91 A17,17 0,1 0,27 57 M27,62 A12,12 0,1 1,27 86 A12,12 0,1 1,27 62"/>
    <path android:strokeColor="#FFFFFFFF" android:strokeWidth="2.6" android:strokeLineCap="round" android:strokeLineJoin="round"
        android:pathData="M20,74 L25,79 L34,68"/>
    <path android:strokeColor="#FFFF9D22" android:strokeWidth="6" android:strokeLineCap="round"
        android:pathData="M39,88 L49,98"/>
</vector>`);
write('values/ic_launcher_background.xml', `<?xml version="1.0" encoding="utf-8"?>
<resources><color name="ic_launcher_background">#0D3157</color></resources>`);
const adaptive = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@drawable/ic_launcher_foreground"/>
</adaptive-icon>`;
// Legacy launchers also receive our custom vector instead of the Capacitor/Android default.
write('mipmap-anydpi/ic_launcher.xml', `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp"
    android:viewportWidth="108" android:viewportHeight="108">
    <path android:fillColor="#FF0D3157" android:pathData="M0,0 L108,0 L108,108 L0,108 Z"/>
    <path android:fillColor="#FFFF9D22" android:pathData="M78,12 A13,13 0,1 0,78 38 A13,13 0,1 0,78 12"/>
    <path android:fillColor="#FFFFFFFF" android:pathData="M10,49 L48,20 L96,49 L91,55 L48,30 L15,56 Z"/>
    <path android:fillColor="#FF0878D1" android:pathData="M15,50 L48,27 L73,40 L43,61 L12,61 Z"/>
    <path android:strokeColor="#FFBDE7FF" android:strokeWidth="1.5" android:pathData="M25,43 L55,57 M36,35 L67,49 M22,51 L50,51 M33,43 L61,43"/>
    <path android:strokeColor="#FFFFFFFF" android:strokeWidth="3" android:pathData="M23,62 L23,84 M45,59 L45,84 M67,52 L67,84 M86,56 L86,84 M18,84 L92,84 M23,70 L86,70 M45,59 L86,59"/>
    <path android:fillColor="#FF0D3157" android:pathData="M27,57 A17,17 0,1 0,27 91 A17,17 0,1 0,27 57 M27,62 A12,12 0,1 1,27 86 A12,12 0,1 1,27 62"/>
    <path android:strokeColor="#FFFFFFFF" android:strokeWidth="2.6" android:strokeLineCap="round" android:pathData="M20,74 L25,79 L34,68"/>
    <path android:strokeColor="#FFFF9D22" android:strokeWidth="6" android:strokeLineCap="round" android:pathData="M39,88 L49,98"/>
</vector>`);
write('mipmap-anydpi-v26/ic_launcher.xml', adaptive);
write('mipmap-anydpi-v26/ic_launcher_round.xml', adaptive);

console.log('Android status bar insets and SolarSquare launcher icon configured.');
