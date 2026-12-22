package com.junglestrike.game;

import android.content.Intent;
import android.webkit.JavascriptInterface;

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
