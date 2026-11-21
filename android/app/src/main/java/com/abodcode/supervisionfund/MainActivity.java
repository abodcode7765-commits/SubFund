package com.abodcode.supervisionfund;

import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import ee.forgr.capacitor_updater.CapacitorUpdaterPlugin;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Register CapacitorUpdater plugin by class
        registerPlugin(CapacitorUpdaterPlugin.class);

        // Configure WebView after bridge is created (delayed to ensure bridge is ready)
        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            WebView webView = getBridge().getWebView();
            if (webView != null) {
                // Disable long-press text selection (copy/paste menu)
                webView.setOnLongClickListener(v -> true);
                webView.setLongClickable(false);
            }
        }, 100);
    }
}