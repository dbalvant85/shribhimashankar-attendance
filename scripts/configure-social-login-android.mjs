import { readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const root = 'android/app/src/main/java';
async function findFile(dir, name) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = await findFile(full, name);
      if (found) return found;
    } else if (entry.name === name) return full;
  }
  return null;
}
const target = await findFile(root, 'MainActivity.java');
if (!target) throw new Error('Capacitor MainActivity.java not found');
const source = `package in.shribhimashankar.biometricattendance;

import android.content.Intent;
import android.os.Bundle;
import android.util.Log;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginHandle;
import ee.forgr.capacitor.social.login.GoogleProvider;
import ee.forgr.capacitor.social.login.ModifiedMainActivityForSocialLoginPlugin;
import ee.forgr.capacitor.social.login.SocialLoginPlugin;

public class MainActivity extends BridgeActivity implements ModifiedMainActivityForSocialLoginPlugin {
  @Override public void onActivityResult(int requestCode, int resultCode, Intent data) {
    super.onActivityResult(requestCode, resultCode, data);
    if (requestCode >= GoogleProvider.REQUEST_AUTHORIZE_GOOGLE_MIN && requestCode < GoogleProvider.REQUEST_AUTHORIZE_GOOGLE_MAX) {
      PluginHandle handle = getBridge().getPlugin("SocialLogin");
      if (handle == null) { Log.i("Google Activity Result", "SocialLogin plugin handle is null"); return; }
      Plugin plugin = handle.getInstance();
      if (plugin instanceof SocialLoginPlugin) ((SocialLoginPlugin) plugin).handleGoogleLoginIntent(requestCode, data);
    }
  }
  @Override public void IHaveModifiedTheMainActivityForTheUseWithSocialLoginPlugin() {}
  @Override protected void onCreate(Bundle savedInstanceState) { super.onCreate(savedInstanceState); }
}
`;
await writeFile(target, source);
console.log('Configured SocialLogin activity:', target);
