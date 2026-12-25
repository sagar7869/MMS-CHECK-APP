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
    <path android:fillColor="#FFFFC247" android:pathData="M77,11 C83.627,11 89,16.373 89,23 C89,29.627 83.627,35 77,35 C70.373,35 65,29.627 65,23 C65,16.373 70.373,11 77,11 Z"/>
    <path android:strokeColor="#FFFFC247" android:strokeWidth="4" android:strokeLineCap="round"
        android:pathData="M77,7 L77,13 M77,33 L77,39 M61,23 L67,23 M87,23 L93,23 M66,12 L70,16 M84,30 L88,34 M88,12 L84,16"/>
    <path android:fillColor="#FFFFFFFF" android:pathData="M19,43 L89,43 L82,86 L26,86 Z"/>
    <path android:fillColor="#FF176FC1" android:pathData="M25,49 L83,49 L78,80 L30,80 Z"/>
    <path android:strokeColor="#FFFFFFFF" android:strokeWidth="2" android:pathData="M44,49 L42,80 M64,49 L62,80 M25,64 L81,64"/>
    <path android:fillColor="#FFFFFFFF" android:pathData="M16,89 L92,89 L92,94 L16,94 Z"/>
</vector>`);
write('values/ic_launcher_background.xml', `<?xml version="1.0" encoding="utf-8"?>
<resources><color name="ic_launcher_background">#0D3157</color></resources>`);
const adaptive = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@drawable/ic_launcher_foreground"/>
</adaptive-icon>`;
write('mipmap-anydpi-v26/ic_launcher.xml', adaptive);
write('mipmap-anydpi-v26/ic_launcher_round.xml', adaptive);

console.log('Android status bar insets and SolarSquare launcher icon configured.');
