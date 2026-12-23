package com.junglestrike.game;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;

import java.io.OutputStream;

/** window.AndroidBridge in the page (called from the WebView's JS thread, hops to the UI thread). */
final class JsBridge {
    private final MainActivity activity;
    private final GameWebView web;

    JsBridge(MainActivity activity, GameWebView web) {
        this.activity = activity;
        this.web = web;
    }

    @JavascriptInterface
    public void lock() {
        activity.runOnUiThread(web::lockMouse);
    }

    @JavascriptInterface
    public void unlock() {
        activity.runOnUiThread(web::unlockMouse);
    }

    /** Store a photo-mode JPEG in the gallery (album "Jungle Strike"). Needs no permission from Android 10 on; older: false. */
    @JavascriptInterface
    public boolean savePhoto(String name, String base64) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q || !name.matches("JungleStrike-[0-9-]+\\.jpg")) return false;
        ContentResolver cr = activity.getContentResolver();
        ContentValues v = new ContentValues();
        v.put(MediaStore.Images.Media.DISPLAY_NAME, name);
        v.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
        v.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Jungle Strike");
        Uri uri = null;
        try {
            uri = cr.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
            if (uri == null) return false;
            try (OutputStream out = cr.openOutputStream(uri)) {
                if (out == null) throw new java.io.IOException("no stream");
                out.write(Base64.decode(base64, Base64.DEFAULT));
            }
            return true;
        } catch (Exception e) {
            if (uri != null) cr.delete(uri, null, null);
            return false;
        }
    }

    /** Share a plain text (performance report) through the Android share sheet. */
    @JavascriptInterface
    public void share(String text) {
        activity.runOnUiThread(() -> {
            Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
            activity.startActivity(Intent.createChooser(send, "Bericht teilen"));
        });
    }

    @JavascriptInterface
    public String info() {
        String v = "?";
        try { v = activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0).versionName; } catch (Exception ignored) { /* keep ? */ }
        return "{\"app\":\"android\",\"version\":\"" + v + "\"}";
    }
}
