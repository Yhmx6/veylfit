
/*
 * 映衣间 Windows 工作区。
 * WebView2 只加载应用随附的资源。文件路径在本机对话框中选择，
 * 从不接收网页传来的文件路径、命令行或通用的“打开 URL”指令。
 */
using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Text;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal sealed class StudioShell : Form
{
    private const string Origin = "https://studio.veylfit.invalid/";
    private const string Entry = Origin + "index.html";
    private readonly WebView2 view = new WebView2();
    private readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = 56*1024*1024, RecursionLimit = 24 };
    private readonly StreamReader input = new StreamReader(Console.OpenStandardInput(), new UTF8Encoding(false), false, 32768);
    private readonly StreamWriter output = new StreamWriter(Console.OpenStandardOutput(), new UTF8Encoding(false), 32768);
    private readonly string root = AppDomain.CurrentDomain.BaseDirectory;
    private readonly bool probing;
    private readonly string capture;
    private readonly Timer boot = new Timer { Interval = 48000 };
    private bool started;
    private bool leaving;
    private DateTime lastClose = DateTime.MinValue;
    private int code = 2;

    private sealed class Picker {
        public readonly string Title;
        public readonly string Filter;
        public readonly string Name;
        public readonly bool Open;
        public Picker(string title, string filter, string name = null) {
            Title = title; Filter = filter; Name = name; Open = (name==null);
        }
    }

    private static readonly Dictionary<string,Picker> Dialogs = new Dictionary<string,Picker>
    {
        {"person.open",new Picker("打开人物档案", "人物档案与旧建档|*.veylfit-person;*.veylfit;*.fitlogic")},
        {"person.saveAs",new Picker("另存人物与试穿记录", "映衣间人物档案|*.veylfit-person","映衣间-人物档案.veylfit-person")},
        {"closet.backup",new Picker("备份本机衣橱","映衣间衣橱备份|*.veylfit-closet","映衣间-衣橱备份.veylfit-closet")},
        {"closet.restore",new Picker("合并衣橱备份","映衣间衣橱备份|*.veylfit-closet")},
        {"handoff.export",new Picker("导出试穿包","试穿交接包|*.zip","映衣间-试穿.zip")},
        {"handoff.copy",new Picker("再次导出原试穿包","试穿交接包|*.zip","映衣间-试穿.zip")},
        {"handoff.retry",new Picker("导出本次修改要求","试穿交接包|*.zip","映衣间-重试.zip")},
        {"calibration.export",new Picker("导出本步人物校准包","人物校准包|*.zip","映衣间-校准.zip")},
        {"candidate.export",new Picker("导出候选参考","人物候选包|*.zip","映衣间-候选.zip")},
        {"advice.export",new Picker("导出松量判断素材","搭配咨询包|*.zip","映衣间-松量判断.zip")},
        {"board.image",new Picker("保存平铺搭配","PNG 图片|*.png","映衣间-搭配.png")},
        {"result.save",new Picker("保存试穿结果","PNG 图片|*.png","映衣间-试穿结果.png")},
        {"planner.list",new Picker("保存衣物清单","文本文件|*.txt","映衣间-出行清单.txt")}
    };

    private StudioShell(bool probe,string screenshot) {
        probing=probe; capture=screenshot;
        Text="映衣间 · Veylfit";
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor = Color.FromArgb(252,250,246);
        StartPosition=FormStartPosition.CenterScreen;
        MinimumSize = new Size(720,460);
        AutoScaleMode=AutoScaleMode.None;
        Rectangle bounds=Screen.PrimaryScreen.WorkingArea;
        float scale;
        using(var g=Graphics.FromHwnd(IntPtr.Zero)) { scale=Math.Max(1f, g.DpiX/96f); }
        int width=Math.Min((int)(1440*scale),bounds.Width-32);
        int height=Math.Min((int)(900*scale),bounds.Height-58);
        ClientSize=new Size(Math.Max(width,690),Math.Max(height,410));
        if(probing) {
            ShowInTaskbar=false;
            Opacity=0.01;
            ClientSize=new Size((int)(1440*scale),(int)(900*scale));
        }
        view.Dock=DockStyle.Fill;
        view.DefaultBackgroundColor=BackColor;
        Controls.Add(view);
        boot.Tick += delegate { if(!started || probing) Finish(4); };
        Shown += Init;
        FormClosing += ClosingRequested;
        output.AutoFlush=true;
    }

    private async void Init(object sender,EventArgs e) {
        boot.Start();
        try {
            var profile=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Veylfit","WebView");
            view.CreationProperties=new CoreWebView2CreationProperties {
                UserDataFolder=profile, IsInPrivateModeEnabled=true,
                ProfileName=probing?"VeylfitCheck":"VeylfitStudio"
            };
            await view.EnsureCoreWebView2Async(null);
            var web=view.CoreWebView2;
            web.Settings.AreHostObjectsAllowed=false;
            web.Settings.AreDefaultContextMenusEnabled=false;
            web.Settings.AreDevToolsEnabled=false;
            web.Settings.AreBrowserAcceleratorKeysEnabled=false;
            web.Settings.IsStatusBarEnabled=false;
            web.Settings.IsZoomControlEnabled=true;
            web.Settings.IsWebMessageEnabled=true;
            web.Settings.IsGeneralAutofillEnabled=false;
            web.Settings.IsPasswordAutosaveEnabled=false;
            web.Settings.IsSwipeNavigationEnabled=false;
            web.SetVirtualHostNameToFolderMapping("studio.veylfit.invalid", Path.Combine(root,"web"),CoreWebView2HostResourceAccessKind.Deny);
            web.NavigationStarting += delegate(object s, CoreWebView2NavigationStartingEventArgs a) {
                if (a.Uri!=Entry || started) a.Cancel=true;
            };
            web.FrameNavigationStarting += delegate(object s, CoreWebView2NavigationStartingEventArgs a){a.Cancel=true;};
            web.NewWindowRequested += delegate(object s, CoreWebView2NewWindowRequestedEventArgs a){a.Handled=true;};
            web.PermissionRequested += delegate(object s, CoreWebView2PermissionRequestedEventArgs a){a.State=CoreWebView2PermissionState.Deny;};
            web.DownloadStarting += delegate(object s, CoreWebView2DownloadStartingEventArgs a){a.Cancel=true;};
            web.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
            web.WebResourceRequested += delegate(object s, CoreWebView2WebResourceRequestedEventArgs a){
                Uri u;
                if (!Uri.TryCreate(a.Request.Uri,UriKind.Absolute,out u) ||
                    (u.Scheme!="data" && u.Scheme!="blob" && !a.Request.Uri.StartsWith(Origin,StringComparison.Ordinal))) {
                    a.Response=web.Environment.CreateWebResourceResponse(new MemoryStream(),403,"Offline","Content-Type: text/plain");
                }
            };
            web.WebMessageReceived += Incoming;
            web.ProcessFailed += delegate(object s,CoreWebView2ProcessFailedEventArgs f) {
                if(f.ProcessFailedKind==CoreWebView2ProcessFailedKind.BrowserProcessExited ||
                   f.ProcessFailedKind==CoreWebView2ProcessFailedKind.RenderProcessExited) BeginInvoke((Action)(()=>Finish(5)));
            };
            view.AllowExternalDrop=true;
            ReadReplies();
            web.Navigate(Entry);
        } catch(Exception ex) {
            Report("startup",ex);
            Finish(3);
        }
    }

    private void Report(string action,Exception e) {
        // Never send exception paths, raw command contents or personal file names.
        try {output.WriteLine(json.Serialize(new {system=action, type=e.GetType().Name}));} catch(IOException){}
    }

    private void Post(string value) {
        if (!leaving && !IsDisposed && view.CoreWebView2!=null && view.CoreWebView2.Source==Entry)
            view.CoreWebView2.PostWebMessageAsJson(value);
    }

    private async void ReadReplies() {
        try {
            while(!leaving && !IsDisposed) {
                string reply=await input.ReadLineAsync();
                if(reply==null) break;
                Post(reply);
            }
            if (!leaving && !IsDisposed) Finish(6);
        } catch(Exception ex) {
            if(!leaving && !IsDisposed) { Report("reply",ex); Finish(6); }
        }
    }

    private string PromptForFile(Picker picker,string hint) {
        using(FileDialog dialog=picker.Open ? (FileDialog)new OpenFileDialog() : new SaveFileDialog()) {
            dialog.Filter=picker.Filter;
            dialog.Title=picker.Title;
            dialog.RestoreDirectory=true;
            dialog.CheckPathExists=true;
            dialog.AddExtension=true;
            if(!picker.Open) {
                string stem=String.IsNullOrWhiteSpace(hint) ? Path.GetFileNameWithoutExtension(picker.Name) : hint;
                foreach(char bad in Path.GetInvalidFileNameChars()) stem=stem.Replace(bad,'-');
                stem=stem.Trim(' ','.');
                if(stem.Length>78) stem=stem.Substring(0,78);
                dialog.DefaultExt=Path.GetExtension(picker.Name).TrimStart('.');
                dialog.FileName=stem+"."+dialog.DefaultExt;
                ((SaveFileDialog)dialog).OverwritePrompt=true;
            }
            return dialog.ShowDialog(this)==DialogResult.OK ? dialog.FileName : null;
        }
    }

    private void Incoming(object sender,CoreWebView2WebMessageReceivedEventArgs e) {
        if(e.Source!=Entry || leaving || view.CoreWebView2.Source!=Entry)return;
        try {
            object[] request=json.Deserialize<object[]>(e.WebMessageAsJson);
            if(request==null || request.Length!=4 || !(request[0] is int) || !(request[1] is string) ||
                !(request[2] is string) || !(request[3] is string))return;
            int id=(int)request[0];
            string op=(string)request[1], body=(string)request[2], hint=(string)request[3];
            if(op.Length>54 || hint.Length>160 || id<0)return;
            // Exit WebView2's callback before opening native modal dialogs.
            BeginInvoke((Action)(()=>HandleCall(id,op,body,hint)));
        } catch(Exception ex) { Report("message",ex); }
    }

    private async void HandleCall(int id,string op,string body,string hint) {
        if(leaving || view.CoreWebView2.Source!=Entry)return;
        try {
            if(op=="host.ready") {
                started=true;
                if(!probing) boot.Stop();
                Post(json.Serialize(new {id=id,ok=true,result=true}));
                if(probing) {
                    await Task.Delay(240);
                    if(!String.IsNullOrEmpty(capture)) {
                        using(var stream=new FileStream(capture,FileMode.Create,FileAccess.Write)) {
                            await view.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,stream);
                        }
                    }
                    output.WriteLine(json.Serialize(new {system="ready",version=CoreWebView2Environment.GetAvailableBrowserVersionString()}));
                    Finish(0);
                }
                return;
            }
            if(op=="host.close") {Finish(0);return;}
            if(op=="host.copy") {
                string text=json.Deserialize<string>(body);
                if(String.IsNullOrEmpty(text)||text.Length>50000) throw new ArgumentException();
                Clipboard.SetText(text,TextDataFormat.UnicodeText);
                Post(json.Serialize(new {id=id,ok=true,result=true}));return;
            }
            string path=null;
            Picker picker;
            if(op=="handoff.folder" || op=="handoff.folderCopy") {
                using(var dialog=new FolderBrowserDialog()) {
                    dialog.Description="请选择保存位置。映衣间将在这里新建独立的试穿文件夹。";
                    dialog.ShowNewFolderButton=true;
                    if(dialog.ShowDialog(this)!=DialogResult.OK) {
                        Post(json.Serialize(new {id=id,ok=true,cancelled=true}));return;
                    }
                    path=dialog.SelectedPath;
                }
            } else if(Dialogs.TryGetValue(op,out picker)) {
                path=PromptForFile(picker,hint);
                if(path==null){Post(json.Serialize(new {id=id,ok=true,cancelled=true}));return;}
            }
            // The argument string remains data. Only this process supplies a path.
            string line=json.Serialize(new {id=id,op=op,args=body,path=path});
            await Enqueue(line);
        } catch(Exception ex) {
            Report("command",ex);
            Post(json.Serialize(new {id=id,ok=false,error="操作没有完成。请关闭占用文件的程序后重试。"}));
        }
    }

    private Task tail=Task.FromResult(0);
    private Task Enqueue(string line){
        tail=tail.ContinueWith(delegate(Task previous){
            if(previous.IsFaulted) throw previous.Exception;
            output.WriteLine(line);
        },TaskScheduler.Default);
        return tail;
    }

    private void ClosingRequested(object sender,FormClosingEventArgs e) {
        if(leaving || !started || probing || e.CloseReason==CloseReason.WindowsShutDown) return;
        e.Cancel=true;
        if(DateTime.UtcNow.Subtract(lastClose).TotalSeconds < 2) {
            if(MessageBox.Show(this,"强制关闭可能丢失尚未保存的改动。仍要退出吗？","关闭映衣间",
                MessageBoxButtons.YesNo,MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2)==DialogResult.Yes) {
                leaving=true;code=0;e.Cancel=false;
            }
            return;
        }
        lastClose=DateTime.UtcNow;
        Post("{\"event\":\"request-close\"}");
    }

    private void Finish(int status) {
        if(leaving)return;
        code=status;
        boot.Stop();
        leaving=true;
        Close();
    }

    [STAThread]
    public static int Main(string[] args) {
        if(args.Length<1 || (args[0]!="--studio" && args[0]!="--probe")) return 2;
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        using (var form=new StudioShell(args[0]=="--probe",args.Length>=2?args[1]:null)) {
            Application.Run(form);
            return form.code;
        }
    }
}
