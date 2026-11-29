package com.ashish.doomqr;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ContentResolver;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.graphics.drawable.ColorDrawable;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Vibrator;
import android.provider.OpenableColumns;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONObject;

/**
 * GRIMHOLD - offline Android shell.
 *
 * The game is entirely local in assets/. This activity supplies fullscreen
 * portrait rendering, haptics, and a native looping music player. The music
 * file is chosen with Android's document picker, its read permission is
 * persisted, and the choice survives restarts.
 */
public class MainActivity extends Activity {
    private static final int BG = 0xFF221111;
    private static final int PICK_AUDIO = 41;
    private static final String PREFS = "grimhold";

    private WebView web;
    private MediaPlayer player;
    private AudioManager audioManager;
    private Object focusRequest; // AudioFocusRequest on API 26+, kept as Object for older devices
    private Uri musicUri;
    private String musicName = "";
    private int volume = 70;
    private boolean muted = false;
    private boolean wantPlaying = false;
    private boolean prepared = false;
    private boolean pausedByLifecycle = false;
    private boolean pausedByFocus = false;
    private SharedPreferences prefs;
    private static final String KEY_GEMS = "gems";
    private static final String KEY_PERK_DMG = "perkDmg";
    private static final String KEY_PERK_HP = "perkHp";
    private static final String KEY_PERK_COINS = "perkCoins";
    private static final String KEY_ACH_PREFIX = "ach_";

    private final AudioManager.OnAudioFocusChangeListener focusListener =
            new AudioManager.OnAudioFocusChangeListener() {
                @Override
                public void onAudioFocusChange(int change) {
                    handleFocus(change);
                }
            };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
        volume = Math.max(0, Math.min(100, prefs.getInt("volume", 70)));
        muted = prefs.getBoolean("muted", false);
        wantPlaying = prefs.getBoolean("wantPlaying", false);
        musicName = prefs.getString("name", "");
        String saved = prefs.getString("uri", null);
        if (saved != null && saved.length() > 0) musicUri = Uri.parse(saved);
        audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);

        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().setBackgroundDrawable(new ColorDrawable(BG));
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }

        web = new WebView(this);
        web.setBackgroundColor(BG);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setLongClickable(false);
        web.setHapticFeedbackEnabled(false);
        web.setOnLongClickListener(new View.OnLongClickListener() {
            @Override
            public boolean onLongClick(View v) {
                return true;
            }
        });

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setTextZoom(100);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return true; // the game is entirely local; never leave the app
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                notifyMusic();
            }
        });

        web.addJavascriptInterface(new Bridge(), "Android");
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
        hideSystemUi();

        if (musicUri != null) restoreMusic();
    }

    /* ---------------- native music ---------------- */

    private void restoreMusic() {
        try {
            preparePlayer(musicUri, musicName, wantPlaying);
        } catch (Throwable t) {
            musicUri = null;
            musicName = "";
            wantPlaying = false;
            prefs.edit().remove("uri").remove("name").putBoolean("wantPlaying", false).apply();
        }
    }

    private void preparePlayer(Uri uri, String name, final boolean playWhenReady) {
        releasePlayer();
        musicUri = uri;
        musicName = name == null ? "" : name;
        wantPlaying = playWhenReady;
        prepared = false;
        player = new MediaPlayer();
        player.setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                .build());
        player.setLooping(true);
        applyVolume();
        player.setOnPreparedListener(new MediaPlayer.OnPreparedListener() {
            @Override
            public void onPrepared(MediaPlayer mp) {
                prepared = true;
                if (wantPlaying && requestFocus()) {
                    try {
                        mp.start();
                    } catch (Throwable ignored) {
                    }
                }
                notifyMusic();
            }
        });
        player.setOnErrorListener(new MediaPlayer.OnErrorListener() {
            @Override
            public boolean onError(MediaPlayer mp, int what, int extra) {
                releasePlayer();
                wantPlaying = false;
                prefs.edit().putBoolean("wantPlaying", false).apply();
                toast("That audio file could not be played.");
                notifyMusic();
                return true;
            }
        });
        try {
            player.setDataSource(this, uri);
            player.prepareAsync();
        } catch (Throwable t) {
            releasePlayer();
            wantPlaying = false;
            toast("That audio file is no longer available.");
            notifyMusic();
        }
        notifyMusic();
    }

    private void releasePlayer() {
        if (player != null) {
            try {
                if (player.isPlaying()) player.stop();
            } catch (Throwable ignored) {
            }
            try {
                player.release();
            } catch (Throwable ignored) {
            }
            player = null;
        }
        prepared = false;
    }

    private boolean requestFocus() {
        if (audioManager == null) return true;
        if (Build.VERSION.SDK_INT >= 26) {
            if (focusRequest == null) {
                focusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                        .setAudioAttributes(new AudioAttributes.Builder()
                                .setUsage(AudioAttributes.USAGE_MEDIA)
                                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                                .build())
                        .setOnAudioFocusChangeListener(focusListener)
                        .setWillPauseWhenDucked(false)
                        .build();
            }
            return audioManager.requestAudioFocus((AudioFocusRequest) focusRequest)
                    == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
        }
        return audioManager.requestAudioFocus(focusListener, AudioManager.STREAM_MUSIC,
                AudioManager.AUDIOFOCUS_GAIN) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
    }

    private void abandonFocus() {
        if (audioManager == null) return;
        if (Build.VERSION.SDK_INT >= 26) {
            if (focusRequest != null) {
                audioManager.abandonAudioFocusRequest((AudioFocusRequest) focusRequest);
            }
        } else {
            audioManager.abandonAudioFocus(focusListener);
        }
    }

    private void handleFocus(int change) {
        if (change == AudioManager.AUDIOFOCUS_GAIN) {
            if (wantPlaying && pausedByFocus && player != null && prepared) {
                try {
                    player.start();
                } catch (Throwable ignored) {
                }
            }
            pausedByFocus = false;
            applyVolume();
            notifyMusic();
        } else if (change == AudioManager.AUDIOFOCUS_LOSS
                || change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) {
            pausedByFocus = true;
            if (player != null && prepared) {
                try {
                    if (player.isPlaying()) player.pause();
                } catch (Throwable ignored) {
                }
            }
            notifyMusic();
        } else if (change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK) {
            if (player != null) player.setVolume(.2f, .2f);
        }
    }

    private void playMusic() {
        if (player == null || !prepared) {
            if (musicUri != null) preparePlayer(musicUri, musicName, true);
            else pickMusic();
            return;
        }
        if (requestFocus()) {
            try {
                player.start();
                wantPlaying = true;
                pausedByFocus = false;
                prefs.edit().putBoolean("wantPlaying", true).apply();
            } catch (Throwable ignored) {
            }
        }
        notifyMusic();
    }

    private void pauseMusic() {
        wantPlaying = false;
        pausedByFocus = false;
        if (player != null && prepared) {
            try {
                if (player.isPlaying()) player.pause();
            } catch (Throwable ignored) {
            }
        }
        prefs.edit().putBoolean("wantPlaying", false).apply();
        notifyMusic();
    }

    private void toggleMusic() {
        if (player != null && prepared) {
            boolean playing = false;
            try {
                playing = player.isPlaying();
            } catch (Throwable ignored) {
            }
            if (playing) pauseMusic(); else playMusic();
        } else {
            playMusic();
        }
    }

    private void toggleMute() {
        muted = !muted;
        prefs.edit().putBoolean("muted", muted).apply();
        applyVolume();
        notifyMusic();
    }

    private void setVolumeInternal(int value) {
        volume = Math.max(0, Math.min(100, value));
        prefs.edit().putInt("volume", volume).apply();
        applyVolume();
        notifyMusic();
    }

    private void applyVolume() {
        if (player == null) return;
        float v = muted ? 0f : volume / 100f;
        try {
            player.setVolume(v, v);
        } catch (Throwable ignored) {
        }
    }

    private void pickMusic() {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("audio/*");
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION
                | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        try {
            startActivityForResult(i, PICK_AUDIO);
        } catch (Throwable t) {
            toast("No file picker is available.");
        }
    }

    private void clearMusic() {
        Uri old = musicUri;
        releasePlayer();
        abandonFocus();
        musicUri = null;
        musicName = "";
        wantPlaying = false;
        pausedByFocus = false;
        if (old != null) {
            try {
                getContentResolver().releasePersistableUriPermission(
                        old, Intent.FLAG_GRANT_READ_URI_PERMISSION);
            } catch (Throwable ignored) {
            }
        }
        prefs.edit().remove("uri").remove("name").putBoolean("wantPlaying", false).apply();
        toast("Music cleared.");
        notifyMusic();
    }

    private String queryName(Uri uri) {
        String name = null;
        ContentResolver cr = getContentResolver();
        Cursor c = null;
        try {
            c = cr.query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null);
            if (c != null && c.moveToFirst()) {
                int idx = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (idx >= 0) name = c.getString(idx);
            }
        } catch (Throwable ignored) {
        } finally {
            if (c != null) c.close();
        }
        if (name == null || name.length() == 0) name = uri.getLastPathSegment();
        return name == null ? "Music" : name;
    }

    private void notifyMusic() {
        if (web == null) return;
        boolean playing = false;
        try {
            playing = player != null && prepared && player.isPlaying();
        } catch (Throwable ignored) {
        }
        String js = "window.onMusicState&&window.onMusicState("
                + (playing ? "true" : "false") + ","
                + (muted ? "true" : "false") + ","
                + JSONObject.quote(musicName == null ? "" : musicName) + ","
                + volume + ");";
        try {
            web.evaluateJavascript(js, null);
        } catch (Throwable ignored) {
        }
    }

    private void toast(String text) {
        try {
            Toast.makeText(this, text, Toast.LENGTH_SHORT).show();
        } catch (Throwable ignored) {
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != PICK_AUDIO || resultCode != RESULT_OK || data == null) return;
        Uri uri = data.getData();
        if (uri == null) return;
        try {
            getContentResolver().takePersistableUriPermission(
                    uri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
        } catch (Throwable ignored) {
        }
        String name = queryName(uri);
        musicUri = uri;
        musicName = name;
        wantPlaying = true;
        prefs.edit().putString("uri", uri.toString())
                .putString("name", name)
                .putBoolean("wantPlaying", true)
                .apply();
        preparePlayer(uri, name, true);
    }

    /* ---------------- bridge ---------------- */

    private class Bridge {
        @JavascriptInterface
        public boolean hasMusicApi() {
            return true;
        }

        @JavascriptInterface
        public void pickMusic() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    MainActivity.this.pickMusic();
                }
            });
        }

        @JavascriptInterface
        public void toggleMusic() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    MainActivity.this.toggleMusic();
                }
            });
        }

        @JavascriptInterface
        public void toggleMute() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    MainActivity.this.toggleMute();
                }
            });
        }

        @JavascriptInterface
        public void setVolume(final int value) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    setVolumeInternal(value);
                }
            });
        }

        @JavascriptInterface
        public void clearMusic() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    MainActivity.this.clearMusic();
                }
            });
        }

        @JavascriptInterface
        public void getMusicState() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    notifyMusic();
                }
            });
        }

        @JavascriptInterface
        public void vibrate(int ms) {
            try {
                Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                if (v == null || !v.hasVibrator()) return;
                int d = Math.max(1, Math.min(ms, 40));
                if (Build.VERSION.SDK_INT >= 26) {
                    v.vibrate(android.os.VibrationEffect.createOneShot(d, 80));
                } else {
                    v.vibrate(d);
                }
            } catch (Throwable ignored) {
            }
        }

        /* ---------- meta progression persistence ---------- */
        @JavascriptInterface
        public int getGems() {
            return prefs.getInt(KEY_GEMS, 0);
        }

        @JavascriptInterface
        public void setGems(final int value) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    prefs.edit().putInt(KEY_GEMS, Math.max(0, value)).apply();
                }
            });
        }

        @JavascriptInterface
        public int getPerk(final String key) {
            return prefs.getInt(key, 0);
        }

        @JavascriptInterface
        public void setPerk(final String key, final int value) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    prefs.edit().putInt(key, Math.max(0, value)).apply();
                }
            });
        }

        @JavascriptInterface
        public boolean getAch(final String id) {
            return prefs.getBoolean(KEY_ACH_PREFIX + id, false);
        }

        @JavascriptInterface
        public void setAch(final String id, final boolean value) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    prefs.edit().putBoolean(KEY_ACH_PREFIX + id, value).apply();
                }
            });
        }

        @JavascriptInterface
        public void addGems(final int amount) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    int cur = prefs.getInt(KEY_GEMS, 0);
                    prefs.edit().putInt(KEY_GEMS, cur + amount).apply();
                    notifyMusic();
                }
            });
        }
    }

    /* ---------------- lifecycle / chrome ---------------- */

    private void hideSystemUi() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemUi();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
        hideSystemUi();
        if (pausedByLifecycle && wantPlaying && player != null && prepared && requestFocus()) {
            try {
                player.start();
            } catch (Throwable ignored) {
            }
        }
        pausedByLifecycle = false;
        notifyMusic();
    }

    @Override
    protected void onPause() {
        if (player != null && prepared) {
            try {
                if (player.isPlaying()) {
                    pausedByLifecycle = true;
                    player.pause();
                }
            } catch (Throwable ignored) {
            }
        }
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override
    public void onBackPressed() {
        new AlertDialog.Builder(this)
                .setTitle("Quit GRIMHOLD?")
                .setMessage("Your current run will be lost. Your music choice is saved.")
                .setPositiveButton("QUIT", new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        finish();
                    }
                })
                .setNegativeButton("KEEP PLAYING", null)
                .show();
    }

    @Override
    protected void onDestroy() {
        releasePlayer();
        abandonFocus();
        if (web != null) {
            web.loadUrl("about:blank");
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
