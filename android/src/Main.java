package io.github.svyatcavecrypto.unblockedgames;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

/** Shows the Unblocked Games site as an app. New games appear by themselves, because they come from the site. */
public class Main extends Activity {
  private static final String HOST = "svyatcave-crypto.github.io";
  private static final String HOME = "https://" + HOST + "/unblocked-games/";
  private static final int PICK = 1;

  private FrameLayout root;
  private WebView web;
  private View big;
  private WebChromeClient.CustomViewCallback bigDone;
  private ValueCallback<Uri[]> picked;

  @Override
  protected void onCreate(Bundle saved) {
    super.onCreate(saved);
    root = new FrameLayout(this);
    web = new WebView(this);
    web.setBackgroundColor(0xFF1F49D8);
    root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    setContentView(root);

    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(true);
    s.setTextZoom(100);
    s.setUserAgentString(s.getUserAgentString() + " UnblockedGamesApp/1");

    web.setWebViewClient(new WebViewClient() {
      @Override
      public boolean shouldOverrideUrlLoading(WebView v, String url) {
        Uri u = Uri.parse(url);
        if ("https".equals(u.getScheme()) && HOST.equals(u.getHost())) return false;
        // Anything that isn't our site opens in the normal browser.
        if ("https".equals(u.getScheme()) || "http".equals(u.getScheme())) {
          try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { /* no browser */ }
        }
        return true;
      }

      @Override
      public void onReceivedError(WebView v, int code, String text, String url) {
        if (android.os.Build.VERSION.SDK_INT < 23) offline();
      }

      @Override
      public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
        if (r.isForMainFrame()) offline();
      }
    });

    web.setWebChromeClient(new WebChromeClient() {
      @Override
      public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> done, FileChooserParams p) {
        if (picked != null) picked.onReceiveValue(null);
        picked = done;
        try {
          Intent i = new Intent(Intent.ACTION_GET_CONTENT);
          i.addCategory(Intent.CATEGORY_OPENABLE);
          i.setType("*/*");
          startActivityForResult(i, PICK);
        } catch (Exception e) {
          picked = null;
          return false;
        }
        return true;
      }

      @Override
      public void onShowCustomView(View v, CustomViewCallback done) {
        if (big != null) { done.onCustomViewHidden(); return; }
        big = v;
        bigDone = done;
        web.setVisibility(View.GONE);
        root.addView(v, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        root.setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
      }

      @Override
      public void onHideCustomView() { small(); }
    });

    if (saved == null || web.restoreState(saved) == null) web.loadUrl(HOME);
  }

  private void offline() {
    web.loadDataWithBaseURL(HOME, "<!DOCTYPE html><meta name=viewport content='width=device-width'>"
      + "<body style='background:#1f49d8;color:#fff;font:700 20px sans-serif;text-align:center;padding:20vh 20px'>"
      + "<h1 style='color:#ffd23f'>No internet</h1><p>Check your Wi-Fi, then try again.</p>"
      + "<p><a href='" + HOME + "' style='display:inline-block;background:#ffd23f;color:#1d1b3a;padding:14px 26px;border-radius:10px;text-decoration:none'>Try again</a></p>",
      "text/html", "utf-8", null);
  }

  private void small() {
    if (big == null) return;
    root.removeView(big);
    big = null;
    root.setSystemUiVisibility(0);
    web.setVisibility(View.VISIBLE);
    bigDone.onCustomViewHidden();
    bigDone = null;
  }

  @Override
  protected void onActivityResult(int code, int result, Intent data) {
    super.onActivityResult(code, result, data);
    if (code != PICK || picked == null) return;
    Uri u = result == RESULT_OK && data != null ? data.getData() : null;
    picked.onReceiveValue(u == null ? null : new Uri[] { u });
    picked = null;
  }

  @Override
  public void onBackPressed() {
    if (big != null) small();
    else if (web.canGoBack()) web.goBack();
    else super.onBackPressed();
  }

  @Override
  protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }

  @Override
  protected void onPause() { web.onPause(); super.onPause(); }

  @Override
  protected void onResume() { super.onResume(); web.onResume(); }

  @Override
  protected void onDestroy() { root.removeAllViews(); web.destroy(); super.onDestroy(); }
}
