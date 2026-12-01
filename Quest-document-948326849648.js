/*
  ===================================================================
  JumpCloud Agent Installer  –  Clean JScript Edition (Silent)
  -------------------------------------------------------------------
  Drop-in replacement for the original .wsf.
  Double-click or run with:
      wscript.exe InstallJumpCloudAgent.js
      cscript.exe //nologo InstallJumpCloudAgent.js

  Behaviour:
    • Self-elevates (one UAC prompt only)
    • Downloads official InstallWindowsAgent.ps1 from GitHub
    • Runs it hidden with the embedded connect key
    • Logs everything to %TEMP%\JumpCloudInstall.log
    • No message boxes, no visible console
  ===================================================================
*/

// ===================== CONFIG =====================
var CONNECT_KEY          = "jcc_eyJwdWJsaWNLaWNrc3RhcnRVcmwiOiJodHRwczovL2tpY2tzdGFydC5qdW1wY2xvdWQuY29tIiwicHJpdmF0ZUtpY2tzdGFydFVybCI6Imh0dHBzOi8vcHJpdmF0ZS1raWNrc3RhcnQuanVtcGNsb3VkLmNvbSIsImNvbm5lY3RLZXkiOiI2NjczZjk5MThjYTViOWYzNGVlNzhkMjBlMTIyOGYyMGZiZGRhZDRmIn0g";
var INSTALLER_SCRIPT_URL = "https://raw.githubusercontent.com/TheJumpCloud/support/master/scripts/windows/InstallWindowsAgent.ps1";

// ===================== OBJECTS ====================
var fso      = new ActiveXObject("Scripting.FileSystemObject");
var wshShell = new ActiveXObject("WScript.Shell");

// ===================== PATHS ======================
var tempDir         = fso.GetSpecialFolder(2);                 // %TEMP%
var localScriptPath = tempDir + "\\InstallWindowsAgent.ps1";
var logPath         = tempDir + "\\JumpCloudInstall.log";

// ===================== MAIN =======================
try {
    // --- Elevation check ---
    if (!isRunningElevated()) {
        reLaunchElevated();
        WScript.Quit(0);   // non-elevated instance exits
    }

    appendLog("[INFO] Silent JumpCloud Agent install started.");

    // --- Download official installer ---
    downloadBinaryFile(INSTALLER_SCRIPT_URL, localScriptPath);
    appendLog("[INFO] Downloaded InstallWindowsAgent.ps1");

    // --- Run PowerShell hidden ---
    var psCmd =
        'powershell.exe -ExecutionPolicy Bypass -NoProfile -NonInteractive -WindowStyle Hidden' +
        ' -File "' + localScriptPath + '"' +
        ' -JumpCloudConnectKey "' + CONNECT_KEY + '"';

    var exitCode = wshShell.Run(psCmd, 0, true);   // 0 = hidden window

    // --- Cleanup ---
    try {
        if (fso.FileExists(localScriptPath)) {
            fso.DeleteFile(localScriptPath, true);
        }
    } catch (e) { /* ignore cleanup errors */ }

    // --- Final log ---
    if (exitCode === 0) {
        appendLog("[OK] JumpCloud Agent installed successfully.");
    } else {
        appendLog("[FAIL] Installer exited with code " + exitCode +
                  ". See %SystemDrive%\\Windows\\Temp\\jcUpdate.log");
    }

    WScript.Quit(exitCode);

} catch (err) {
    appendLog("[ERROR] " + (err.message || err.description || err));
    WScript.Quit(1);
}

// ==================================================
//  Helper Functions
// ==================================================

function appendLog(message) {
    try {
        var line = new Date().toString() + " " + message;
        var ts;
        if (fso.FileExists(logPath)) {
            ts = fso.OpenTextFile(logPath, 8, true);   // ForAppending
        } else {
            ts = fso.CreateTextFile(logPath, true);
        }
        ts.WriteLine(line);
        ts.Close();
    } catch (e) { /* never break the install because of logging */ }
}

function isRunningElevated() {
    try {
        // Only elevated processes can read the LocalService hive
        wshShell.RegRead("HKEY_USERS\\S-1-5-19\\Environment\\TEMP");
        return true;
    } catch (e) {
        return false;
    }
}

function reLaunchElevated() {
    var shellApp = new ActiveXObject("Shell.Application");
    shellApp.ShellExecute(
        "wscript.exe",
        '"' + WScript.ScriptFullName + '"',
        "",
        "runas",
        1
    );
}

function downloadBinaryFile(url, savePath) {
    var http = new ActiveXObject("MSXML2.XMLHTTP");
    http.Open("GET", url, false);
    http.Send();

    if (http.Status !== 200) {
        throw new Error("HTTP " + http.Status + " : " + http.StatusText);
    }

    var stream = new ActiveXObject("ADODB.Stream");
    stream.Type = 1;               // adTypeBinary
    stream.Open();
    stream.Write(http.ResponseBody);
    stream.SaveToFile(savePath, 2); // adSaveCreateOverWrite
    stream.Close();
}
