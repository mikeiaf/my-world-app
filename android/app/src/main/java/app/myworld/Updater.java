package app.myworld;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import android.util.Base64;
import android.webkit.WebResourceResponse;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.KeyFactory;
import java.security.MessageDigest;
import java.security.PublicKey;
import java.security.Signature;
import java.security.spec.X509EncodedKeySpec;
import org.json.JSONObject;

/**
 * Keeps the page inside the app up to date without reinstalling.
 * A new page is accepted only if it carries a signature made with the app's own private key, and it is
 * served from the same internal address, so progress on the tablet is kept. If a new page fails to
 * start twice, it is dropped and the page that came with the app is used again.
 */
class Updater {
  private static final String BASE = "https://mikeiaf.github.io/my-world-app/family/";
  private static final String KEY = "MIICIjANBgkqhkiG9w0BAQEFAAOCAg8AMIICCgKCAgEA0jNcrYozygkE7S3MkWNqUMrz3g0gLhHACz2wSisbcLK9G5EVGPUwFLCb4yMteSneVT1Uk2usZHCxqfnvowh5ZPm+/u3Evg79dFk/hvgqqpHl7mtHApKvnBfimzTIixEXZsyUS2DLvlqAjc7lOD5buMQgy5g1g+MQoqi3b/hPzEkPnNNGIV0dsYxoZfst9fdUpppUARy4SHkJLNlBloJ/h3jhd5Qv+7CUNJ8EHnBbm473VaEmP+V+9f5e/T+o9KkoXe6qKfxTcnLRAZIvMWQwLTeXswLeE5T8Xvh2uOpmvyn9b1dDu4F39hXxpPSjQaum0Yu2Hdd/G+4KJqy+7+zzud9gXUmzksyWZapHvCTr4k5Ne5E0YgIf+XH+SV/4juHXgAtKBIKewxouQBZAADLo2V2p4nC9iDl038DrRhevZlNvbXv67yC6NhO6oLACWcIEJgeV6pkOt62L/vOsa9NrqKCCxkRj6/30EeZ0MJbTi8wcXWybvzG4kQucoBasDhniwCYtP6X8z4ISgkIVOcy6u6/PD83cOz0qgII+S3RpEIqjOZ6J2+DyeBSt9JISkEcbbAbk5xL6vToqyY2hBZ9FH0cuhdjjwJnSQHuCIXQulxRDZ27N46XdNDcD4k4pQR9X1G7OUg6SVmr0/LPVwvW0n+NXKLi7pCIbZHU4lMod5MsCAwEAAQ==";
  private static final int MAX = 8 * 1024 * 1024;
  private static final long EVERY = 60 * 60 * 1000L;

  private final Context ctx;
  private final SharedPreferences prefs;
  private final File page;
  private final long bundled;
  private final Runnable ready;
  private long lastCheck = 0;
  private boolean busy = false;

  Updater(Context c, Runnable ready) {
    ctx = c.getApplicationContext();
    this.ready = ready;
    prefs = ctx.getSharedPreferences("updates", Context.MODE_PRIVATE);
    page = new File(ctx.getFilesDir(), "page.html");
    long b = 0;
    try (InputStream in = ctx.getAssets().open("www/build.txt")) { b = Long.parseLong(new String(read(in), "UTF-8").trim()); } catch (Exception e) {}
    bundled = b;
    if (page.exists() && prefs.getLong("build", 0) <= bundled) drop(false); // the installed app is newer
  }

  private synchronized void drop(boolean bad) {
    SharedPreferences.Editor e = prefs.edit();
    if (bad) e.putLong("bad", prefs.getLong("build", 0));
    e.putLong("build", 0).putInt("tries", 0).commit();
    page.delete();
  }

  /** The downloaded page, when the app asks for its main page and there is one. */
  synchronized WebResourceResponse page(Uri u) {
    if (!"appassets.androidplatform.net".equals(u.getHost()) || !"/assets/www/index.html".equals(u.getPath()) || !page.exists()) return null;
    int tries = prefs.getInt("tries", 0);
    if (tries >= 2) { drop(true); return null; }
    try {
      WebResourceResponse r = new WebResourceResponse("text/html", "UTF-8", new FileInputStream(page));
      prefs.edit().putInt("tries", tries + 1).commit();
      return r;
    } catch (Exception e) { return null; }
  }

  /** The page started properly. */
  void confirmed() { prefs.edit().putInt("tries", 0).commit(); }

  void check() {
    long now = System.currentTimeMillis();
    synchronized (this) {
      if (busy || (lastCheck != 0 && now - lastCheck < EVERY)) return;
      busy = true;
    }
    new Thread(() -> {
      try {
        if (download()) ready.run();
        lastCheck = now;
      } catch (Exception e) { /* no connection: try again next time the app opens */ }
      finally { synchronized (Updater.this) { busy = false; } }
    }).start();
  }

  private boolean download() throws Exception {
    JSONObject o = new JSONObject(new String(get(BASE + "update.json?t=" + System.currentTimeMillis()), "UTF-8"));
    long build = o.getLong("build");
    if (build <= Math.max(bundled, prefs.getLong("build", 0)) || build == prefs.getLong("bad", 0)) return false;
    String sha = o.getString("sha256");
    PublicKey key = KeyFactory.getInstance("RSA").generatePublic(new X509EncodedKeySpec(Base64.decode(KEY, Base64.DEFAULT)));
    Signature sig = Signature.getInstance("SHA256withRSA");
    sig.initVerify(key);
    sig.update((build + "\n" + sha).getBytes("UTF-8"));
    if (!sig.verify(Base64.decode(o.getString("sig"), Base64.DEFAULT))) return false;
    byte[] html = get(BASE + "index.html?b=" + build);
    StringBuilder hex = new StringBuilder();
    for (byte x : MessageDigest.getInstance("SHA-256").digest(html)) hex.append(String.format("%02x", x));
    if (!hex.toString().equals(sha)) return false;
    File tmp = new File(ctx.getFilesDir(), "page.tmp");
    try (FileOutputStream out = new FileOutputStream(tmp)) { out.write(html); out.getFD().sync(); }
    synchronized (this) {
      if (!tmp.renameTo(page)) return false;
      prefs.edit().putLong("build", build).putInt("tries", 0).commit();
    }
    return true;
  }

  private static byte[] get(String u) throws Exception {
    HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection();
    c.setConnectTimeout(15000); c.setReadTimeout(30000); c.setUseCaches(false);
    try {
      if (c.getResponseCode() != 200) throw new Exception("http " + c.getResponseCode());
      try (InputStream in = c.getInputStream()) { return read(in); }
    } finally { c.disconnect(); }
  }

  private static byte[] read(InputStream in) throws Exception {
    ByteArrayOutputStream out = new ByteArrayOutputStream();
    byte[] b = new byte[16384];
    for (int n; (n = in.read(b)) > 0; ) { out.write(b, 0, n); if (out.size() > MAX) throw new Exception("too big"); }
    return out.toByteArray();
  }
}
