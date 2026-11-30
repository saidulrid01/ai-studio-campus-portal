package com.afmc.campusapp;

import android.os.Bundle;
import android.webkit.JavascriptInterface;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    public class AfmcNativeBridge {
        @JavascriptInterface
        public void exitApp() {
            runOnUiThread(() -> finish());
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (bridge != null && bridge.getWebView() != null) {
            bridge.getWebView().addJavascriptInterface(new AfmcNativeBridge(), "AfmcNative");
        }

        // Route Android hardware & gesture Back through the WebView stack before falling back to OS exit.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (bridge != null && bridge.getWebView() != null) {
                    final OnBackPressedCallback self = this;
                    bridge.eval(
                        "(function(){ try { return Boolean(window.__afmcHandleBack && window.__afmcHandleBack()); } catch(e) { return false; } })()",
                        result -> runOnUiThread(() -> {
                            if ("true".equals(result)) {
                                return;
                            }
                            if (bridge.getWebView().canGoBack()) {
                                bridge.getWebView().goBack();
                                return;
                            }
                            self.setEnabled(false);
                            getOnBackPressedDispatcher().onBackPressed();
                            self.setEnabled(true);
                        })
                    );
                    return;
                }
                setEnabled(false);
                getOnBackPressedDispatcher().onBackPressed();
                setEnabled(true);
            }
        });
    }
}
