package com.junglestrike.game;

import android.annotation.SuppressLint;
import android.content.Context;
import android.view.MotionEvent;
import android.webkit.WebView;

import java.util.Locale;

/**
 * WebView with native mouse capture. While the game wants "pointer lock" (JS side: js/input/android-bridge.js) the
 * view holds Android pointer capture; relative movement, buttons and wheel arrive in dispatchCapturedPointerEvent
 * and are forwarded to window.__androidBridge (batched: one call per frame for movement).
 */
@SuppressLint("ViewConstructor")
final class GameWebView extends WebView {
    private static final String JS = "window.__androidBridge&&window.__androidBridge.";

    private boolean wanted;          // the game asked for the lock
    private int lastButtons;
    private float pendingDx, pendingDy;
    private boolean flushPosted;
    private final Runnable flush = new Runnable() {
        @Override public void run() {
            flushPosted = false;
            flushMove();
        }
    };

    GameWebView(Context context) {
        super(context);
        setFocusable(true);
        setFocusableInTouchMode(true);
    }

    /** UI thread. Game requests the mouse (pointer lock). */
    void lockMouse() {
        wanted = true;
        requestFocus();
        if (hasPointerCapture()) call("captured(true)");
        else requestPointerCapture();
    }

    /** UI thread. Game releases the mouse. */
    void unlockMouse() {
        wanted = false;
        if (hasPointerCapture()) releasePointerCapture();
        else call("captured(false)");
    }

    boolean mouseWanted() { return wanted; }

    @Override
    public void onPointerCaptureChange(boolean hasCapture) {
        super.onPointerCaptureChange(hasCapture);
        lastButtons = 0;
        pendingDx = pendingDy = 0;
        if (hasCapture && !wanted) { releasePointerCapture(); return; }   // restored by Android while the game is in a menu
        call(hasCapture ? "captured(true)" : "captured(false)");
    }

    @Override
    public boolean dispatchCapturedPointerEvent(MotionEvent e) {
        if (!wanted) return super.dispatchCapturedPointerEvent(e);
        int action = e.getActionMasked();
        if (action == MotionEvent.ACTION_SCROLL) {
            float v = e.getAxisValue(MotionEvent.AXIS_VSCROLL);
            if (v != 0) { flushMove(); call(String.format(Locale.US, "wheel(%.2f)", -v * 100f)); }
        }
        if (action == MotionEvent.ACTION_MOVE || action == MotionEvent.ACTION_HOVER_MOVE) {
            // relative device: x/y are deltas; add the batched history samples too
            for (int i = 0; i < e.getHistorySize(); i++) {
                pendingDx += e.getHistoricalX(i);
                pendingDy += e.getHistoricalY(i);
            }
            pendingDx += e.getX();
            pendingDy += e.getY();
            if (!flushPosted) { flushPosted = true; postOnAnimation(flush); }
        }
        int buttons = e.getButtonState();
        int changed = buttons ^ lastButtons;
        if (changed != 0) {
            flushMove();
            sendButton(changed, buttons, MotionEvent.BUTTON_PRIMARY, 0);
            sendButton(changed, buttons, MotionEvent.BUTTON_TERTIARY, 1);
            sendButton(changed, buttons, MotionEvent.BUTTON_SECONDARY, 2);
            sendButton(changed, buttons, MotionEvent.BUTTON_BACK, 3);
            sendButton(changed, buttons, MotionEvent.BUTTON_FORWARD, 4);
            lastButtons = buttons;
        }
        return true;
    }

    private void sendButton(int changed, int buttons, int mask, int jsButton) {
        if ((changed & mask) != 0) call("button(" + jsButton + "," + ((buttons & mask) != 0) + ")");
    }

    private void flushMove() {
        if (pendingDx == 0 && pendingDy == 0) return;
        call(String.format(Locale.US, "move(%.2f,%.2f)", pendingDx, pendingDy));
        pendingDx = pendingDy = 0;
    }

    /** Call window.__androidBridge.<expr> in the page (UI thread). */
    void call(String expr) {
        evaluateJavascript(JS + expr, null);
    }
}
