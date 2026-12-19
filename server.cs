// Swingstead shared-world server. Compiled on the fly by server.ps1 (C# 5 / .NET Framework 4.8).
using System;
using System.Collections;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Security;
using System.Net.Sockets;
using System.Security.Authentication;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;

public class Client {
  public int id; public string uid = ""; public string name = "Tuff"; public string color = "#ff9966";
  public bool opus; public double[] pos; public int voiceN; public DateTime voiceT = DateTime.MinValue; public Room room; public Stream s; public TcpClient tcp; public DateTime sparkAt = DateTime.MinValue;
  public BlockingCollection<byte[]> q = new BlockingCollection<byte[]>();
}
public class Nation {
  public int id; public string name, c1, c2; public int pat, gold; public bool open = true;
  public List<string> members = new List<string>(); public List<string> names = new List<string>();
  public List<int[]> claims = new List<int[]>(); public List<int> war = new List<int>(); public List<int> offers = new List<int>();
}
public class Ent {
  public int id, hp, max; public string kind, on, uid; public int[] b; public double[] p; public List<int> seats = new List<int>();
}
public class Village { public int id, x, y, z; public string name; }
public class Save {
  public int seed, nextId; public bool pvp = true; public List<int> edits; public List<Nation> nations; public List<Ent> ents; public List<Village> villages;
}
public class Room {
  public string code; public bool IsPublic { get { return code.StartsWith("public-"); } } public int seed, nextId = 1; public bool pvp = true, dirty;
  public Dictionary<int, int> edits = new Dictionary<int, int>();
  public List<Nation> nations = new List<Nation>(); public List<Ent> ents = new List<Ent>();
  public List<Village> villages; public List<Client> clients = new List<Client>();
  public string mode = ""; public List<int> sparked = new List<int>();
}

public static class SwingServer {
  const int N = 192, H = 48, CLAIM = 16, PUBMAX = 10;
  static string root; static X509Certificate2 cert; static int nextClient = 1;
  static Dictionary<string, Room> rooms = new Dictionary<string, Room>();
  static readonly Random rnd = new Random();
  static readonly Dictionary<string, string> types = new Dictionary<string, string> {
    {".html", "text/html; charset=utf-8"}, {".js", "text/javascript; charset=utf-8"} };

  static JavaScriptSerializer J() { var j = new JavaScriptSerializer(); j.MaxJsonLength = 64 * 1024 * 1024; return j; }
  static Dictionary<string, object> D(params object[] kv) {
    var d = new Dictionary<string, object>(); for (int i = 0; i < kv.Length; i += 2) d[(string)kv[i]] = kv[i + 1]; return d; }

  public static void Start(string dir, int httpPort, int httpsPort) {
    root = dir; Directory.CreateDirectory(Path.Combine(root, "worlds"));
    cert = LoadCert();
    Listen(IPAddress.Loopback, httpPort, false);   // this PC and tunnels only
    Listen(IPAddress.Any, httpsPort, true);        // headsets and friends on the same Wi-Fi
    var t = new Thread(Ticker); t.IsBackground = true; t.Start();
  }
  static X509Certificate2 LoadCert() {
    string f = Path.Combine(root, "local-cert.pfx");
    if (!File.Exists(f)) {
      using (var rsa = RSA.Create()) {
        rsa.KeySize = 2048;
        var r = new CertificateRequest("CN=Swingstead local server", rsa, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
        var san = new SubjectAlternativeNameBuilder(); san.AddDnsName("localhost");
        foreach (var ip in LocalIPs()) san.AddIpAddress(IPAddress.Parse(ip));
        r.CertificateExtensions.Add(san.Build());
        r.CertificateExtensions.Add(new X509BasicConstraintsExtension(false, false, 0, true));
        using (var c = r.CreateSelfSigned(DateTimeOffset.Now.AddDays(-1), DateTimeOffset.Now.AddYears(2)))
          File.WriteAllBytes(f, c.Export(X509ContentType.Pfx, "swing"));
      }
    }
    return new X509Certificate2(File.ReadAllBytes(f), "swing");
  }
  public static string[] LocalIPs() {
    // Only adapters that have a router, so virtual-machine adapters are not offered as headset addresses.
    return System.Net.NetworkInformation.NetworkInterface.GetAllNetworkInterfaces()
      .Where(n => n.OperationalStatus == System.Net.NetworkInformation.OperationalStatus.Up).Select(n => n.GetIPProperties())
      .Where(p => p.GatewayAddresses.Any(g => g.Address.AddressFamily == AddressFamily.InterNetwork && !g.Address.Equals(IPAddress.Any)))
      .SelectMany(p => p.UnicastAddresses).Where(u => u.Address.AddressFamily == AddressFamily.InterNetwork).Select(u => u.Address.ToString()).Distinct().ToArray();
  }
  static void Listen(IPAddress ip, int port, bool tls) {
    var l = new TcpListener(ip, port); l.Start();
    var t = new Thread(() => { while (true) { try { var c = l.AcceptTcpClient(); var h = new Thread(() => Handle(c, tls)); h.IsBackground = true; h.Start(); } catch { Thread.Sleep(50); } } });
    t.IsBackground = true; t.Start();
  }

  // ---------- HTTP + WebSocket ----------
  static void Handle(TcpClient tcp, bool tls) {
    Client me = null;
    try {
      tcp.NoDelay = true; tcp.ReceiveTimeout = 15000; tcp.SendTimeout = 15000;
      Stream s = tcp.GetStream();
      if (tls) { var ssl = new SslStream(s, false); ssl.AuthenticateAsServer(cert, false, SslProtocols.Tls12, false); s = ssl; }
      var sb = new StringBuilder(); int ch;
      while ((ch = s.ReadByte()) >= 0) { sb.Append((char)ch); if (sb.Length > 16384) return; if (ch == 10 && sb.ToString(Math.Max(0, sb.Length - 4), Math.Min(4, sb.Length)) == "\r\n\r\n") break; }
      var lines = sb.ToString().Split(new[] { "\r\n" }, StringSplitOptions.None);
      var first = lines[0].Split(' '); if (first.Length < 2) return;
      var hd = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
      foreach (var ln in lines.Skip(1)) { int i = ln.IndexOf(':'); if (i > 0) hd[ln.Substring(0, i)] = ln.Substring(i + 1).Trim(); }
      string path = first[1].Split('?')[0];
      if (path == "/ws" && hd.ContainsKey("Sec-WebSocket-Key")) {
        string acc; using (var sha = SHA1.Create()) acc = Convert.ToBase64String(sha.ComputeHash(Encoding.ASCII.GetBytes(hd["Sec-WebSocket-Key"] + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11")));
        var b = Encoding.ASCII.GetBytes("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + acc + "\r\n\r\n");
        s.Write(b, 0, b.Length); s.Flush();
        tcp.ReceiveTimeout = 45000;
        me = new Client { s = s, tcp = tcp, id = Interlocked.Increment(ref nextClient) };
        var w = new Thread(() => Writer(me)); w.IsBackground = true; w.Start();
        ReadLoop(me); return;
      }
      ServeFile(s, path);
    } catch { } finally {
      if (me != null) { Leave(me); try { me.q.CompleteAdding(); } catch { } }
      try { tcp.Close(); } catch { }
    }
  }
  static void ServeFile(Stream s, string path) {
    if (path == "/") path = "/index.html";
    byte[] body = null; string type = "text/plain"; string status = "404 Not Found";
    // Only plain file names that really exist in the web folder are ever served.
    if (Regex.IsMatch(path, "^/[a-z]+\\.(html|js)$")) {
      string f = Path.Combine(root, "docs", path.Substring(1));
      if (File.Exists(f)) { body = File.ReadAllBytes(f); type = types[Path.GetExtension(f)]; status = "200 OK"; }
    }
    if (body == null) body = Encoding.UTF8.GetBytes("Not found");
    var h = Encoding.ASCII.GetBytes("HTTP/1.1 " + status + "\r\nContent-Type: " + type + "\r\nContent-Length: " + body.Length +
      "\r\nCache-Control: no-cache\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n");
    s.Write(h, 0, h.Length); s.Write(body, 0, body.Length); s.Flush();
  }
  static void Writer(Client c) {
    try { foreach (var f in c.q.GetConsumingEnumerable()) { c.s.Write(f, 0, f.Length); c.s.Flush(); } } catch { try { c.tcp.Close(); } catch { } }
  }
  static byte[] Frame(int op, byte[] d) {
    var ms = new MemoryStream(); ms.WriteByte((byte)(0x80 | op));
    if (d.Length < 126) ms.WriteByte((byte)d.Length);
    else if (d.Length < 65536) { ms.WriteByte(126); ms.WriteByte((byte)(d.Length >> 8)); ms.WriteByte((byte)d.Length); }
    else { ms.WriteByte(127); for (int i = 7; i >= 0; i--) ms.WriteByte((byte)((long)d.Length >> (8 * i))); }
    ms.Write(d, 0, d.Length); return ms.ToArray();
  }
  static bool Fill(Stream s, byte[] b, int n) { int o = 0; while (o < n) { int r = s.Read(b, o, n - o); if (r <= 0) return false; o += r; } return true; }
  static void ReadLoop(Client c) {
    var h = new byte[8]; var msg = new MemoryStream(); int kind = 1;
    while (true) {
      if (!Fill(c.s, h, 2)) return;
      bool fin = (h[0] & 0x80) != 0; int op = h[0] & 15; bool masked = (h[1] & 0x80) != 0; long len = h[1] & 127;
      if (len == 126) { if (!Fill(c.s, h, 2)) return; len = (h[0] << 8) | h[1]; }
      else if (len == 127) { if (!Fill(c.s, h, 8)) return; len = 0; for (int i = 0; i < 8; i++) len = (len << 8) | h[i]; }
      if (!masked || len < 0 || len + msg.Length > 1 << 20) return;
      var mask = new byte[4]; if (!Fill(c.s, mask, 4)) return;
      var d = new byte[len]; if (!Fill(c.s, d, (int)len)) return;
      for (int i = 0; i < d.Length; i++) d[i] ^= mask[i & 3];
      if (op == 8) return;
      if (op == 9) { Post(c, Frame(10, d)); continue; }
      if (op == 10) continue;
      if (op != 0) kind = op; msg.Write(d, 0, d.Length);
      if (fin) {
        var all = msg.ToArray(); msg = new MemoryStream(); if (kind == 2) { Voice(c, all); continue; }
        string t = Encoding.UTF8.GetString(all);
        try { var m = J().DeserializeObject(t) as Dictionary<string, object>; if (m != null) Message(c, m); }
        catch (Exception e) { Console.WriteLine("Ignored a bad message from " + c.name + ": " + e.Message); }
      }
    }
  }
  static void Post(Client c, byte[] f) { try { if (c.q.Count > 2000) c.tcp.Close(); else c.q.Add(f); } catch { } }
  static void Send(Client c, object o) { Post(c, Frame(1, Encoding.UTF8.GetBytes(J().Serialize(o)))); }
  static void Cast(Room r, object o, Client except = null) {
    var f = Frame(1, Encoding.UTF8.GetBytes(J().Serialize(o)));
    foreach (var c in r.clients) if (c != except) Post(c, f);
  }

  // Voice is passed straight on to the players who should hear it. It is never stored.
  static void Voice(Client c, byte[] d) {
    var r = c.room; if (r == null || d.Length < 5 || d.Length > 1400 || d[0] != 1 || d[1] > 2) return;
    var now = DateTime.UtcNow; if ((now - c.voiceT).TotalSeconds >= 1) { c.voiceT = now; c.voiceN = 0; } if (++c.voiceN > 80) return;
    var o = new byte[d.Length + 3]; BitConverter.GetBytes(c.id).CopyTo(o, 0); Array.Copy(d, 1, o, 4, d.Length - 1); var f = Frame(2, o);
    lock (r) {
      var n = d[1] == 1 ? NationOf(r, c.uid) : null; if (d[1] == 1 && n == null) return;
      foreach (var v in r.clients) {
        if (v == c || v.q.Count > 120) continue;
        if (d[1] == 1 && !n.members.Contains(v.uid)) continue;
        if (d[1] == 0 && (c.pos == null || v.pos == null || Math.Pow(c.pos[0] - v.pos[0], 2) + Math.Pow(c.pos[1] - v.pos[1], 2) + Math.Pow(c.pos[2] - v.pos[2], 2) > 45 * 45)) continue;
        Post(v, f);
      }
    }
  }

  // ---------- rooms ----------
  static string FileOf(string code) { return Path.Combine(root, "worlds", "world-" + code + ".json"); }
  static Room GetRoom(string code) {
    lock (rooms) {
      Room r; if (rooms.TryGetValue(code, out r)) return r;
      r = new Room { code = code }; string f = FileOf(code);
      if (File.Exists(f)) {
        var s = J().Deserialize<Save>(File.ReadAllText(f));
        r.seed = s.seed; r.nextId = s.nextId; r.pvp = s.pvp; r.nations = s.nations; r.ents = s.ents; r.villages = s.villages;
        for (int i = 0; i + 1 < s.edits.Count; i += 2) r.edits[s.edits[i]] = s.edits[i + 1];
        foreach (var e in r.ents) e.seats.Clear();
      } else {
        if (!r.IsPublic && Directory.GetFiles(Path.Combine(root, "worlds")).Length >= 70) return null;
        r.seed = rnd.Next(1, 1000000); r.dirty = true;
      }
      rooms[code] = r; return r;
    }
  }
  public static void SaveAll() {
    Room[] rs; lock (rooms) rs = rooms.Values.ToArray();
    foreach (var r in rs) {
      string text = null;
      lock (r) {
        if (!r.dirty) continue; r.dirty = false;
        var e = new List<int>(r.edits.Count * 2); foreach (var k in r.edits) { e.Add(k.Key); e.Add(k.Value); }
        text = J().Serialize(new Save { seed = r.seed, nextId = r.nextId, pvp = r.pvp, edits = e, nations = r.nations, ents = r.ents, villages = r.villages });
      }
      try { string f = FileOf(r.code); File.WriteAllText(f + ".tmp", text); if (File.Exists(f)) File.Replace(f + ".tmp", f, null); else File.Move(f + ".tmp", f); }
      catch (Exception ex) { r.dirty = true; Console.WriteLine("Save failed: " + ex.Message); }
    }
  }
  static void Ticker() {
    int n = 0;
    while (true) {
      Thread.Sleep(1000); n++;
      try {
        Room[] rs; lock (rooms) rs = rooms.Values.ToArray();
        if (n % 60 == 0) foreach (var r in rs) lock (r) {
          if (r.villages == null || r.clients.Count == 0) continue; bool ch = false;
          foreach (var v in r.villages) { var o = Owner(r, v.x, v.z); if (o != null) { o.gold += 5; ch = true; } }
          if (ch) { r.dirty = true; Nations(r); }
        }
        if (n % 10 == 0) { SaveAll(); foreach (var r in rs) lock (r) Cast(r, D("t", "ping")); }
      } catch (Exception e) { Console.WriteLine(e.Message); }
    }
  }
  static void Leave(Client c) {
    var r = c.room; if (r == null) return;
    lock (r) {
      r.clients.Remove(c); foreach (var e in r.ents) if (e.seats.Remove(c.id)) Seats(r, e);
      Cast(r, D("t", "left", "id", c.id));
      if (r.sparked.Remove(c.id) && r.mode != "") { if (r.sparked.Count == 0 && r.clients.Count > 0) r.sparked.Add(r.clients[0].id); }
      if (r.clients.Count < 2) { r.mode = ""; r.sparked.Clear(); }
      Spark(r, "");
    }
    c.room = null; Console.WriteLine(c.name + " left " + r.code);
  }

  // ---------- helpers ----------
  static int I(object o) { return (int)Math.Round(Convert.ToDouble(o)); }
  static string S(Dictionary<string, object> m, string k, int max) {
    object o; string s = m.TryGetValue(k, out o) && o != null ? o.ToString() : "";
    s = Regex.Replace(s, "[\\p{C}<>]", "").Trim(); return s.Length > max ? s.Substring(0, max) : s; }
  static string Col(string s) { return Regex.IsMatch(s, "^#[0-9a-fA-F]{6}$") ? s : "#ff9966"; }
  static Nation NationOf(Room r, string uid) { return r.nations.FirstOrDefault(n => n.members.Contains(uid)); }
  static Nation Owner(Room r, int x, int z) { return r.nations.FirstOrDefault(n => n.claims.Any(c => Math.Abs(c[0] - x) <= CLAIM && Math.Abs(c[1] - z) <= CLAIM)); }
  static object Pub(Nation n) { return D("id", n.id, "name", n.name, "c1", n.c1, "c2", n.c2, "pat", n.pat, "gold", n.gold, "open", n.open, "names", n.names, "claims", n.claims, "war", n.war, "offers", n.offers); }
  static object Pub(Ent e) { return D("id", e.id, "kind", e.kind, "on", e.on, "b", e.b, "p", e.p, "hp", e.hp, "max", e.max, "seats", e.seats); }
  static object Pub(Room r, Client c) { var n = NationOf(r, c.uid); return D("id", c.id, "opus", c.opus, "name", c.name, "color", c.color, "nat", n == null ? 0 : n.id, "lead", n != null && n.members[0] == c.uid); }
  static void Nations(Room r) { r.dirty = true; Cast(r, D("t", "nations", "nations", r.nations.Select(n => Pub(n)).ToArray(), "players", r.clients.Select(c => Pub(r, c)).ToArray())); }
  static void Seats(Room r, Ent e) { Cast(r, D("t", "seats", "id", e.id, "seats", e.seats)); }
  static void Spark(Room r, string msg) { Cast(r, D("t", "spark", "mode", r.mode, "ids", r.sparked, "msg", msg)); }
  static void Say(Client c, string s) { Send(c, D("t", "say", "msg", s)); }

  static bool Flag(Dictionary<string, object> m, string k) { object o; return m.TryGetValue(k, out o) && o is bool && (bool)o; }
  static bool Exists(string code) { lock (rooms) return rooms.ContainsKey(code) || File.Exists(FileOf(code)); }
  // Fills the busiest public lobby that still has space, and opens another when all are full.
  static Room PublicRoom(string want) {
    lock (rooms) {
      Room best = null, r; if (Regex.IsMatch(want, "^public-([1-9]|1[0-9]|20)$") && rooms.TryGetValue(want, out r) && r.clients.Count < PUBMAX) return r;
      for (int i = 1; i <= 20; i++) if (rooms.TryGetValue("public-" + i, out r) && r.clients.Count < PUBMAX && (best == null || r.clients.Count > best.clients.Count)) best = r;
      for (int i = 1; best == null && i <= 20; i++) if (!rooms.ContainsKey("public-" + i)) best = GetRoom("public-" + i);
      return best;
    }
  }
  static void Lobbies(Client c) {
    var l = new List<object>(); int all = 0;
    lock (rooms) foreach (var r in rooms.Values.OrderBy(x => x.code.Length).ThenBy(x => x.code)) { int n = r.clients.Count; all += n; if (r.IsPublic && n > 0) l.Add(D("code", r.code, "n", int.Parse(r.code.Substring(7)), "players", n, "max", PUBMAX)); }
    Send(c, D("t", "lobbies", "list", l, "online", all));
  }
  // In public lobbies damage only counts between nations at war, so nobody can bully newcomers.
  static bool CanHurt(Room r, string from, string to) { if (!r.pvp) return false; if (!r.IsPublic) return true; var a = NationOf(r, from); var b = NationOf(r, to); return a != null && b != null && a.war.Contains(b.id); }

  static void Message(Client c, Dictionary<string, object> m) {
    string t = S(m, "t", 12);
    if (t == "hello") {
      bool pub = Flag(m, "pub"); string code = Regex.Replace(S(m, "room", 20).ToLowerInvariant(), "[^a-z0-9-]", "");
      if (!pub && (code.Length < 3 || code.StartsWith("public"))) { Say(c, "That code cannot be used. Try another."); return; }
      if (!pub && !Flag(m, "create") && !Exists(code)) { Thread.Sleep(400); Send(c, D("t", "nocode", "code", code)); return; }
      c.name = S(m, "name", 16); if (c.name == "") c.name = "Tuff"; c.color = Col(S(m, "color", 7)); c.uid = S(m, "uid", 40); object op; c.opus = m.TryGetValue("opus", out op) && op is bool && (bool)op;
      if (c.uid.Length < 8) return;
      var nr = pub ? PublicRoom(code) : GetRoom(code); if (nr == null) { Say(c, "This server has too many worlds already."); return; }
      lock (nr) {
        if (nr == c.room) return; if (nr.clients.Count >= (nr.IsPublic ? PUBMAX : 24)) { Say(c, "That world is full."); return; }
      }
      Leave(c); c.pos = null; code = nr.code;
      lock (nr) {
        c.room = nr; nr.clients.Add(c);
        var el = new List<int>(nr.edits.Count * 2); foreach (var k in nr.edits) { el.Add(k.Key); el.Add(k.Value); }
        Send(c, D("t", "welcome", "id", c.id, "room", code, "pub", nr.IsPublic, "seed", nr.seed, "now", (DateTime.UtcNow - new DateTime(2026, 1, 1)).TotalSeconds, "edits", el, "pvp", nr.pvp,
          "nations", nr.nations.Select(n => Pub(n)).ToArray(), "ents", nr.ents.Select(e => Pub(e)).ToArray(), "villages", nr.villages,
          "players", nr.clients.Select(p => Pub(nr, p)).ToArray(), "mode", nr.mode, "ids", nr.sparked));
        Cast(nr, D("t", "join", "p", Pub(nr, c)), c);
      }
      Console.WriteLine(c.name + " joined " + code); return;
    }
    if (t == "lobbies") { Lobbies(c); return; }
    if (t == "hub") { Leave(c); return; }
    var r = c.room; if (r == null) return;
    lock (r) {
      switch (t) {
        case "pose": { var a = (object[])m["p"]; if (a.Length < 3 || a.Length > 24) return; c.pos = new[] { Convert.ToDouble(a[0]), Convert.ToDouble(a[1]), Convert.ToDouble(a[2]) }; Cast(r, D("t", "pose", "id", c.id, "p", a), c); break; }
        case "edit": {
          var a = (object[])m["c"]; if (a.Length > 12000) return; var ok = new List<int>(); bool denied = false; var mine = NationOf(r, c.uid);
          for (int i = 0; i + 1 < a.Length; i += 2) {
            int k = I(a[i]), b = I(a[i + 1]); if (k < N * N || k >= N * N * H || b < 0 || b > 30) continue;
            var o = Owner(r, k % N, (k / N) % N);
            if (o != null && o != mine && (mine == null || !o.war.Contains(mine.id))) { denied = true; continue; }
            r.edits[k] = b; ok.Add(k); ok.Add(b);
          }
          if (ok.Count > 0) { r.dirty = true; Cast(r, D("t", "edit", "c", ok)); }
          if (denied) Say(c, "Another nation owns that land."); break; }
        case "shot": m["id"] = c.id; Cast(r, m, c); break;
        case "phit": {
          if (!r.pvp) return; int to = I(m["to"]); var v = r.clients.FirstOrDefault(x => x.id == to); if (v == null) return;
          var a = NationOf(r, c.uid); if (a != null && a == NationOf(r, v.uid) || !CanHurt(r, c.uid, v.uid)) return;
          Send(v, D("t", "hurt", "d", Math.Max(0, Math.Min(100, I(m["d"]))), "by", c.name)); break; }
        case "ko": Cast(r, D("t", "say", "msg", S(m, "by", 16) + " knocked out " + c.name)); break;
        case "pvp": if (r.IsPublic) { Say(c, "In public lobbies, only nations at war can hurt each other."); return; } r.pvp = !r.pvp; r.dirty = true; Cast(r, D("t", "pvp", "on", r.pvp)); break;
        // vehicles
        case "spawn": {
          string k = S(m, "kind", 10); var b = ((object[])m["b"]).Select(o => I(o)).ToArray(); var p = ((object[])m["p"]).Select(o => Convert.ToDouble(o)).ToArray();
          if ((k != "ship" && k != "plane" && k != "artillery") || b.Length < 4 || b.Length > 2400 || b.Length % 4 != 0 || p.Length != 6) return;
          for (int i = 0; i < b.Length; i++) if (i % 4 == 3 ? (b[i] < 1 || b[i] > 30) : Math.Abs(b[i]) > 60) return;
          if (r.ents.Count >= 40) { Say(c, "This world already has 40 machines. Scrap one first."); return; }
          int hp = Math.Min(500, 60 + b.Length / 2);
          var e = new Ent { id = r.nextId++, kind = k, b = b, p = p, on = c.name, uid = c.uid, hp = hp, max = hp };
          r.ents.Add(e); r.dirty = true; Cast(r, D("t", "ent", "e", Pub(e))); break; }
        case "board": { int id = I(m["id"]); var e = r.ents.FirstOrDefault(x => x.id == id); if (e == null || e.seats.Count >= 8) return;
          foreach (var o in r.ents) if (o.seats.Remove(c.id)) Seats(r, o); e.seats.Add(c.id); Seats(r, e); break; }
        case "unboard": foreach (var o in r.ents) if (o.seats.Remove(c.id)) Seats(r, o); break;
        case "ev": { int id = I(m["id"]); var e = r.ents.FirstOrDefault(x => x.id == id); if (e == null || e.seats.Count == 0 || e.seats[0] != c.id) return;
          var p = ((object[])m["p"]).Select(o => Convert.ToDouble(o)).ToArray(); if (p.Length != 6) return; e.p = p; r.dirty = true; Cast(r, D("t", "ev", "id", id, "p", p), c); break; }
        case "ehit": { int id = I(m["id"]); var e = r.ents.FirstOrDefault(x => x.id == id); if (e == null || !CanHurt(r, c.uid, e.uid)) return;
          e.hp -= Math.Max(0, Math.Min(100, I(m["d"]))); r.dirty = true;
          if (e.hp <= 0) { r.ents.Remove(e); Cast(r, D("t", "egone", "id", id, "boom", true)); } else Cast(r, D("t", "ehp", "id", id, "hp", e.hp)); break; }
        case "scrap": { int id = I(m["id"]); var e = r.ents.FirstOrDefault(x => x.id == id && x.uid == c.uid); if (e == null) return; r.ents.Remove(e); r.dirty = true; Cast(r, D("t", "egone", "id", id, "boom", false)); break; }
        // villages
        case "genv": if (r.villages == null) { r.villages = new List<Village>(); foreach (var o in ((object[])m["v"]).Take(12)) AddVillage(r, (Dictionary<string, object>)o); Cast(r, D("t", "villages", "v", r.villages)); } break;
        case "village": if (r.villages == null || r.villages.Count >= 30) { Say(c, "This world has enough villages."); return; }
          AddVillage(r, m); Cast(r, D("t", "villages", "v", r.villages)); Cast(r, D("t", "say", "msg", c.name + " founded the village of " + S(m, "name", 20))); break;
        // nations
        case "found": { if (NationOf(r, c.uid) != null) { Say(c, "Leave your nation first."); return; }
          string nm = S(m, "name", 20); if (nm == "" || r.nations.Count >= 24 || r.nations.Any(x => x.name == nm)) { Say(c, "Pick another name."); return; }
          var n = new Nation { id = r.nextId++, name = nm, c1 = Col(S(m, "c1", 7)), c2 = Col(S(m, "c2", 7)), pat = Math.Abs(I(m["pat"])) % 4, gold = 20 };
          n.members.Add(c.uid); n.names.Add(c.name); r.nations.Add(n); Nations(r); Cast(r, D("t", "say", "msg", "The nation of " + nm + " is born!")); break; }
        case "joinn": { int id = I(m["id"]); var n = r.nations.FirstOrDefault(x => x.id == id); if (n == null || NationOf(r, c.uid) != null) return;
          if (!n.open) { Say(c, n.name + " is closed to new members."); return; } n.members.Add(c.uid); n.names.Add(c.name); Nations(r); break; }
        case "leaven": { var n = NationOf(r, c.uid); if (n == null) return; int i = n.members.IndexOf(c.uid); n.members.RemoveAt(i); n.names.RemoveAt(i);
          if (n.members.Count == 0) { r.nations.Remove(n); foreach (var o in r.nations) { o.war.Remove(n.id); o.offers.Remove(n.id); } } Nations(r); break; }
        case "open": { var n = NationOf(r, c.uid); if (n != null && n.members[0] == c.uid) { n.open = !n.open; Nations(r); } break; }
        case "claim": { var n = NationOf(r, c.uid); if (n == null) { Say(c, "Found or join a nation first."); return; }
          int x = I(m["x"]), z = I(m["z"]), cost = n.claims.Count == 0 ? 0 : 15;
          if (x < 0 || z < 0 || x >= N || z >= N) return;
          if (n.gold < cost) { Say(c, "A new claim costs 15 glint. Mine glint or hold villages."); return; }
          if (r.nations.Any(o => o.claims.Any(q => Math.Abs(q[0] - x) <= CLAIM * 2 && Math.Abs(q[1] - z) <= CLAIM * 2))) { Say(c, "Too close to land that is already claimed."); return; }
          n.gold -= cost; n.claims.Add(new[] { x, z }); Nations(r); Cast(r, D("t", "say", "msg", n.name + " claimed new land")); break; }
        case "war": { var n = NationOf(r, c.uid); int id = I(m["id"]); var o = r.nations.FirstOrDefault(x => x.id == id);
          if (n == null || o == null || o == n) return; if (n.members[0] != c.uid) { Say(c, "Only the founder can do that."); return; }
          if (!n.war.Contains(id)) { n.war.Add(id); o.war.Add(n.id); n.offers.Remove(id); o.offers.Remove(n.id); Cast(r, D("t", "say", "msg", n.name + " declared war on " + o.name)); }
          else if (o.offers.Contains(n.id)) { n.war.Remove(id); o.war.Remove(n.id); o.offers.Remove(n.id); n.offers.Remove(id); Cast(r, D("t", "say", "msg", n.name + " and " + o.name + " made peace")); }
          else if (!n.offers.Contains(id)) { n.offers.Add(id); Cast(r, D("t", "say", "msg", n.name + " offers peace to " + o.name)); }
          Nations(r); break; }
        case "gold": { var n = NationOf(r, c.uid); if (n != null) { n.gold += Math.Max(0, Math.Min(5, I(m["n"]))); Nations(r); } break; }
        // spark tag
        case "game": { string md = S(m, "mode", 8); if (md == "") { r.mode = ""; r.sparked.Clear(); Spark(r, "Spark tag ended"); return; }
          if (r.clients.Count < 2) { Say(c, "Spark tag needs at least 2 players."); return; }
          r.mode = md == "spread" ? "spread" : "pass"; r.sparked.Clear(); var f = r.clients[rnd.Next(r.clients.Count)]; f.sparkAt = DateTime.UtcNow; r.sparked.Add(f.id); Spark(r, f.name + " has the spark!"); break; }
        case "pass": { int to = I(m["to"]); var v = r.clients.FirstOrDefault(x => x.id == to);
          if (r.mode == "" || v == null || !r.sparked.Contains(c.id) || r.sparked.Contains(to) || (DateTime.UtcNow - c.sparkAt).TotalSeconds < 1.5) return;
          v.sparkAt = DateTime.UtcNow; if (r.mode == "pass") r.sparked.Clear(); r.sparked.Add(to);
          if (r.mode == "spread" && r.sparked.Count >= r.clients.Count) { r.mode = ""; r.sparked.Clear(); Spark(r, v.name + " lasted longest and wins!"); }
          else Spark(r, c.name + " sparked " + v.name); break; }
      }
    }
  }
  static void AddVillage(Room r, Dictionary<string, object> m) {
    int x = I(m["x"]), y = I(m["y"]), z = I(m["z"]); if (x < 0 || z < 0 || y < 1 || x >= N || z >= N || y >= H) return;
    r.villages.Add(new Village { id = r.nextId++, x = x, y = y, z = z, name = S(m, "name", 20) }); r.dirty = true;
  }
}
