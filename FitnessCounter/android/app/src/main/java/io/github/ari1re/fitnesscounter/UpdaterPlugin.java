package io.github.ari1re.fitnesscounter;

import android.app.ActivityOptions;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.net.ConnectivityManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Downloads a build from this repo's releases and hands it to Android's installer.
 * Android itself refuses an APK that is not signed with the same key as the installed app.
 */
@CapacitorPlugin(name = "Updater")
public class UpdaterPlugin extends Plugin {

    private static final String SOURCE = "https://github.com/Ari1re/FitnessTracker/releases/download/";
    private static final String STATUS = "io.github.ari1re.fitnesscounter.INSTALL_STATUS";
    private final ExecutorService worker = Executors.newSingleThreadExecutor();

    private File apk() {
        return new File(getContext().getCacheDir(), "update.apk");
    }

    private long installedBuild() throws Exception {
        return getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0).getLongVersionCode();
    }

    /** Build number of a downloaded APK that is really a newer copy of this app, otherwise 0. */
    private long downloadedBuild() {
        try {
            File f = apk();
            if (!f.exists()) return 0;
            PackageInfo p = getContext().getPackageManager().getPackageArchiveInfo(f.getPath(), 0);
            if (p != null && getContext().getPackageName().equals(p.packageName) && p.getLongVersionCode() > installedBuild()) return p.getLongVersionCode();
            f.delete();
        } catch (Exception ignored) {}
        return 0;
    }

    @PluginMethod
    public void status(PluginCall call) {
        worker.execute(() -> {
            ConnectivityManager net = (ConnectivityManager) getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
            JSObject o = new JSObject();
            o.put("downloaded", downloadedBuild());
            o.put("metered", net.isActiveNetworkMetered());
            o.put("allowed", getContext().getPackageManager().canRequestPackageInstalls());
            o.put("silent", canInstallSilently());
            call.resolve(o);
        });
    }

    /** Android 12+ lets an app replace itself without asking once it was also the one that installed itself. */
    private boolean canInstallSilently() {
        if (Build.VERSION.SDK_INT < 31 || !getContext().getPackageManager().canRequestPackageInstalls()) return false;
        try {
            String me = getContext().getPackageName();
            return me.equals(getContext().getPackageManager().getInstallSourceInfo(me).getInstallingPackageName());
        } catch (Exception e) {
            return false;
        }
    }

    @PluginMethod
    public void download(PluginCall call) {
        String url = call.getString("url", "");
        if (!url.startsWith(SOURCE)) {
            call.reject("Not a FitnessCounter release");
            return;
        }
        worker.execute(() -> {
            File part = new File(getContext().getCacheDir(), "update.part");
            HttpURLConnection c = null;
            try {
                c = (HttpURLConnection) new URL(url).openConnection();
                c.setConnectTimeout(15000);
                c.setReadTimeout(30000);
                if (c.getResponseCode() != 200) throw new IOException("GitHub answered " + c.getResponseCode());
                long total = c.getContentLengthLong(), done = 0;
                int shown = -1;
                try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(part)) {
                    byte[] buf = new byte[65536];
                    for (int n; (n = in.read(buf)) >= 0; ) {
                        out.write(buf, 0, n);
                        done += n;
                        int pct = total > 0 ? (int) (done * 100 / total) : 0;
                        if (pct != shown) {
                            shown = pct;
                            JSObject p = new JSObject();
                            p.put("percent", pct);
                            notifyListeners("progress", p);
                        }
                    }
                }
                if (total > 0 && done != total) throw new IOException("The download was cut off");
                apk().delete();
                if (!part.renameTo(apk())) throw new IOException("The download could not be saved");
                long build = downloadedBuild();
                if (build == 0) throw new IOException("The downloaded file is not a newer FitnessCounter");
                JSObject o = new JSObject();
                o.put("downloaded", build);
                call.resolve(o);
            } catch (Exception e) {
                part.delete();
                call.reject(e.getMessage() == null ? "Download failed" : e.getMessage());
            } finally {
                if (c != null) c.disconnect();
            }
        });
    }

    /** Opens Android's "Install unknown apps" switch for this app and reports how it was left. */
    @PluginMethod
    public void askPermission(PluginCall call) {
        startActivityForResult(call, new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName())), "permissionDone");
    }

    @ActivityCallback
    private void permissionDone(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject o = new JSObject();
        o.put("allowed", getContext().getPackageManager().canRequestPackageInstalls());
        call.resolve(o);
    }

    @PluginMethod
    public void install(PluginCall call) {
        boolean quiet = Boolean.TRUE.equals(call.getBoolean("quiet", false));
        worker.execute(() -> {
            PackageInstaller installer = getContext().getPackageManager().getPackageInstaller();
            int id = -1;
            try {
                if (downloadedBuild() == 0) throw new IOException("The update needs to be downloaded again");
                File f = apk();
                PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                params.setAppPackageName(getContext().getPackageName());
                params.setSize(f.length());
                // After the first update installed this way, Android can let later ones through without asking.
                if (Build.VERSION.SDK_INT >= 31) params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
                id = installer.createSession(params);
                try (PackageInstaller.Session s = installer.openSession(id)) {
                    try (InputStream in = new FileInputStream(f); OutputStream out = s.openWrite("base.apk", 0, f.length())) {
                        byte[] buf = new byte[65536];
                        for (int n; (n = in.read(buf)) >= 0; ) out.write(buf, 0, n);
                        s.fsync(out);
                    }
                    s.commit((quiet ? quietIntent() : statusIntent()).getIntentSender());
                }
                call.resolve();
            } catch (Exception e) {
                if (id >= 0) try { installer.abandonSession(id); } catch (Exception ignored) {}
                call.reject(e.getMessage() == null ? "Install failed" : e.getMessage());
            }
        });
    }

    private PendingIntent quietIntent() {
        Intent i = new Intent(getContext(), QuietInstallReceiver.class);
        return PendingIntent.getBroadcast(getContext(), 8, i, PendingIntent.FLAG_MUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    /** Goes to MainActivity, which is on screen and can show Android's confirmation. */
    private PendingIntent statusIntent() {
        Intent i = new Intent(getContext(), MainActivity.class).setAction(STATUS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        Bundle options = null;
        if (Build.VERSION.SDK_INT >= 34) {
            options = ActivityOptions.makeBasic()
                .setPendingIntentCreatorBackgroundActivityStartMode(ActivityOptions.MODE_BACKGROUND_ACTIVITY_START_ALLOWED).toBundle();
        }
        int mutable = Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0;
        return PendingIntent.getActivity(getContext(), 7, i, mutable | PendingIntent.FLAG_UPDATE_CURRENT, options);
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (!STATUS.equals(intent.getAction())) return;
        int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent confirm = intent.getParcelableExtra(Intent.EXTRA_INTENT);
            // Only ever forward the system's own installer screen.
            if (confirm != null && confirm.resolveActivity(getContext().getPackageManager()) != null && isSystem(confirm)) getActivity().startActivity(confirm);
            return;
        }
        JSObject o = new JSObject();
        o.put("ok", status == PackageInstaller.STATUS_SUCCESS);
        o.put("cancelled", status == PackageInstaller.STATUS_FAILURE_ABORTED);
        o.put("message", intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
        notifyListeners("installed", o);
    }

    private boolean isSystem(Intent i) {
        try {
            String pkg = i.resolveActivity(getContext().getPackageManager()).getPackageName();
            return (getContext().getPackageManager().getApplicationInfo(pkg, 0).flags & android.content.pm.ApplicationInfo.FLAG_SYSTEM) != 0;
        } catch (Exception e) {
            return false;
        }
    }

    @Override
    protected void handleOnDestroy() {
        worker.shutdown();
        super.handleOnDestroy();
    }
}
