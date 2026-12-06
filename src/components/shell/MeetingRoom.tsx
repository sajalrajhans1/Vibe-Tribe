"use client";

// v16 (ported from v15): a meeting inside a clan, like a huddle: voice first, camera and screen sharing on demand, up to 8 people.
// Browsers connect to each other directly (WebRTC, one connection per pair) using the "perfect negotiation" pattern;
// /api/community/meet/[id] is only the switchboard that passes offers, answers and ICE candidates along.
import { useCallback, useEffect, useRef, useState } from "react";
import { api, icon, type Person } from "@/components/community/client";
import { useShell } from "./Shell";
import g from "@/components/community/game.module.css";
import c from "@/components/community/community.module.css";
const avatarSrc = (a: string) => (a.startsWith("/") ? a : "/ui/av-1.webp");

type PeerInfo = { userId: string; mic: boolean; cam: boolean; screen: boolean; person: Person | null };
type Poll = {
  meeting: { id: string; slug: string; title: string; status: "live" | "ended"; hostId: string };
  canEnd: boolean;
  peers: PeerInfo[];
  signals: { seq: number; from: string; data: { description?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit } }[];
};
type Conn = { pc: RTCPeerConnection; polite: boolean; makingOffer: boolean; ignoreOffer: boolean; video: RTCRtpSender | null };

// a public STUN server lets two browsers on different networks find each other (no media goes through it)
const ICE: RTCConfiguration = { iceServers: [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }] };

export default function MeetingRoom({ id, onClose }: { id: string; onClose: () => void }) {
  const { me, needAccount } = useShell();
  const [info, setInfo] = useState<Poll | null>(null);
  const [remote, setRemote] = useState<Record<string, MediaStream>>({});
  const [mic, setMic] = useState(true);
  const [cam, setCam] = useState(false);
  const [screen, setScreen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [ended, setEnded] = useState<string | null>(null);

  const conns = useRef(new Map<string, Conn>());
  const local = useRef<MediaStream>(new MediaStream());
  const videoTrack = useRef<MediaStreamTrack | null>(null); // camera or screen, whichever is on
  const camTrack = useRef<MediaStreamTrack | null>(null);
  const after = useRef(0);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const alive = useRef(true);
  const selfView = useRef<HTMLVideoElement>(null);

  // signals must arrive in the order they were made, so every send waits for the one before it
  const send = useCallback(
    (to: string, data: unknown) => {
      queue.current = queue.current.then(() => api(`/api/community/meet/${id}`, { action: "signal", to, data }));
    },
    [id],
  );
  const report = useCallback((s: Partial<{ mic: boolean; cam: boolean; screen: boolean }>) => api(`/api/community/meet/${id}`, { action: "state", ...s }), [id]);

  const connect = useCallback(
    (uid: string) => {
      const have = conns.current.get(uid);
      if (have) return have;
      const pc = new RTCPeerConnection(ICE);
      const conn: Conn = { pc, polite: (me?.id ?? "") > uid, makingOffer: false, ignoreOffer: false, video: null };
      conns.current.set(uid, conn);
      for (const t of local.current.getAudioTracks()) pc.addTrack(t, local.current);
      if (videoTrack.current) conn.video = pc.addTrack(videoTrack.current, local.current);
      pc.onnegotiationneeded = async () => {
        try {
          conn.makingOffer = true;
          await pc.setLocalDescription();
          send(uid, { description: pc.localDescription });
        } catch {
          // a newer negotiation will follow
        } finally {
          conn.makingOffer = false;
        }
      };
      pc.onicecandidate = ({ candidate }) => candidate && send(uid, { candidate: candidate.toJSON() });
      pc.ontrack = ({ track, streams }) => {
        const s = streams[0] ?? new MediaStream([track]);
        setRemote((r) => ({ ...r, [uid]: s }));
        track.onunmute = () => setRemote((r) => ({ ...r, [uid]: s }));
      };
      pc.onconnectionstatechange = () => pc.connectionState === "failed" && pc.restartIce();
      return conn;
    },
    [me?.id, send],
  );

  const drop = useCallback((uid: string) => {
    conns.current.get(uid)?.pc.close();
    conns.current.delete(uid);
    setRemote((r) => {
      const { [uid]: _gone, ...rest } = r;
      return rest;
    });
  }, []);

  async function onSignal(from: string, data: Poll["signals"][number]["data"]) {
    const conn = connect(from);
    const { pc } = conn;
    try {
      if (data.description) {
        const collision = data.description.type === "offer" && (conn.makingOffer || pc.signalingState !== "stable");
        conn.ignoreOffer = !conn.polite && collision;
        if (conn.ignoreOffer) return;
        await pc.setRemoteDescription(data.description);
        if (data.description.type === "offer") {
          await pc.setLocalDescription();
          send(from, { description: pc.localDescription });
        }
      } else if (data.candidate) {
        try {
          await pc.addIceCandidate(data.candidate);
        } catch (e) {
          if (!conn.ignoreOffer) throw e;
        }
      }
    } catch {
      // a broken negotiation recovers on the next offer
    }
  }

  // join: microphone (if allowed), then poll the switchboard
  useEffect(() => {
    if (!me) {
      needAccount("meet");
      onClose();
      return;
    }
    alive.current = true;
    let timer: ReturnType<typeof setTimeout>;
    (async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        for (const t of s.getAudioTracks()) local.current.addTrack(t);
      } catch {
        setMic(false);
        setNote("No microphone, so you're listening only. Allow the microphone in your browser to talk.");
      }
      const j = await api(`/api/community/meet/${id}`, { action: "join" });
      if (!j.ok) {
        setEnded(j.data.error ?? "Couldn't join this meeting.");
        return;
      }
      if (!local.current.getAudioTracks().length) report({ mic: false });
      const tick = async () => {
        if (!alive.current) return;
        const r = await api<Poll>(`/api/community/meet/${id}?in=1&after=${after.current}`);
        if (r.ok && alive.current) {
          setInfo(r.data);
          if (r.data.meeting.status === "ended") {
            setEnded("The host ended this meeting.");
            return;
          }
          const here = new Set(r.data.peers.map((p) => p.userId));
          for (const p of r.data.peers) if (p.userId !== me.id) connect(p.userId);
          for (const uid of [...conns.current.keys()]) if (!here.has(uid)) drop(uid);
          for (const s of r.data.signals) {
            after.current = Math.max(after.current, s.seq);
            await onSignal(s.from, s.data);
          }
        }
        timer = setTimeout(tick, 1200);
      };
      tick();
    })();
    return () => {
      alive.current = false;
      clearTimeout(timer);
      for (const uid of [...conns.current.keys()]) drop(uid);
      for (const t of local.current.getTracks()) t.stop();
      videoTrack.current?.stop();
      camTrack.current?.stop();
      fetch(`/api/community/meet/${id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "leave" }), keepalive: true });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // the one outgoing video slot: camera, screen or nothing
  function setVideo(track: MediaStreamTrack | null) {
    videoTrack.current = track;
    for (const conn of conns.current.values()) {
      if (track && conn.video) conn.video.replaceTrack(track);
      else if (track) conn.video = conn.pc.addTrack(track, local.current);
      else if (conn.video) {
        conn.pc.removeTrack(conn.video);
        conn.video = null;
      }
    }
    if (selfView.current) selfView.current.srcObject = track ? new MediaStream([track]) : null;
  }

  function toggleMic() {
    const tracks = local.current.getAudioTracks();
    if (!tracks.length) return setNote("Allow the microphone in your browser, then rejoin to talk.");
    const on = !mic;
    for (const t of tracks) t.enabled = on;
    setMic(on);
    report({ mic: on });
  }

  async function toggleCam() {
    if (cam) {
      camTrack.current?.stop();
      camTrack.current = null;
      if (!screen) setVideo(null);
      setCam(false);
      report({ cam: false });
      return;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { max: 24 } } });
      camTrack.current = s.getVideoTracks()[0];
      if (!screen) setVideo(camTrack.current);
      setCam(true);
      report({ cam: true });
    } catch {
      setNote("Your browser didn't allow the camera.");
    }
  }

  async function toggleScreen() {
    if (screen) {
      videoTrack.current?.stop();
      setVideo(camTrack.current);
      setScreen(false);
      report({ screen: false });
      return;
    }
    try {
      const s = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { max: 15 } }, audio: false });
      const t = s.getVideoTracks()[0];
      t.onended = () => {
        setVideo(camTrack.current);
        setScreen(false);
        report({ screen: false });
      };
      setVideo(t);
      setScreen(true);
      report({ screen: true });
    } catch {
      setNote("Screen sharing was cancelled or isn't available on this device.");
    }
  }

  async function end() {
    await api(`/api/community/meet/${id}`, { action: "end" });
    onClose();
  }

  const others = (info?.peers ?? []).filter((p) => p.userId !== me?.id);
  const canShare = typeof navigator !== "undefined" && !!navigator.mediaDevices?.getDisplayMedia;

  return (
    <div className={c.meeting} role="dialog" aria-modal="true" aria-label="Meeting">
      <div className={c.meetTop}>
        <div>
          <h2 className={g.title}>{info?.meeting.title ?? "Joining…"}</h2>
          <div className={c.note} style={{ textAlign: "left" }}>{others.length + 1} in the room · voice{canShare ? ", camera and screen" : " and camera"}</div>
        </div>
        {info?.canEnd && <button className={`${g.btn} ${g.small} ${g.red}`} onClick={end}>End for all</button>}
      </div>

      {ended ? (
        <div className={c.grid} style={{ placeItems: "center" }}>
          <div className={`${g.panel}`} style={{ textAlign: "center", maxWidth: 360 }}>
            <p className={c.story}>{ended}</p>
            <button className={g.btn} onClick={onClose}>Back to the city</button>
          </div>
        </div>
      ) : (
        <div className={c.grid}>
          {/* you */}
          <div className={`${c.tile} ${screen ? c.screenShare : ""}`}>
            <video ref={selfView} autoPlay playsInline muted style={{ opacity: cam || screen ? 1 : 0, transform: screen ? undefined : "scaleX(-1)" }} />
            {!cam && !screen && me && <img className={c.face} src={avatarSrc(me.avatar)} alt="" />}
            <span className={c.tag}>{!mic && <img src={icon("mic-off")} alt="Muted" />}{me?.name} (you){screen ? " · sharing" : ""}</span>
          </div>
          {others.map((p) => <Tile key={p.userId} p={p} stream={remote[p.userId]} />)}
        </div>
      )}

      {note && <p className={c.note}>{note}</p>}
      {!ended && (
        <div className={c.bar}>
          <button className={g.iconBtn} onClick={toggleMic} aria-label={mic ? "Mute" : "Unmute"}><img src={icon(mic ? "mic" : "mic-off")} alt="" /><span className={g.label}>{mic ? "Mute" : "Unmute"}</span></button>
          <button className={g.iconBtn} onClick={toggleCam} aria-label={cam ? "Camera off" : "Camera on"}><img src={icon(cam ? "video" : "video-off")} alt="" /><span className={g.label}>{cam ? "Cam off" : "Cam on"}</span></button>
          {canShare && <button className={g.iconBtn} onClick={toggleScreen} aria-label={screen ? "Stop sharing" : "Share screen"}><img src={icon("screen")} alt="" /><span className={g.label}>{screen ? "Stop" : "Share"}</span></button>}
          <button className={g.iconBtn} onClick={onClose} aria-label="Leave meeting"><img src={icon("hangup")} alt="" /><span className={g.label}>Leave</span></button>
        </div>
      )}
    </div>
  );
}

function Tile({ p, stream }: { p: PeerInfo; stream?: MediaStream }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current && stream && ref.current.srcObject !== stream) ref.current.srcObject = stream;
  }, [stream]);
  const showVideo = p.cam || p.screen;
  return (
    <div className={`${c.tile} ${p.screen ? c.screenShare : ""}`}>
      {/* always mounted so their voice plays even with the camera off */}
      <video ref={ref} autoPlay playsInline style={{ opacity: showVideo ? 1 : 0 }} />
      {!showVideo && <img className={c.face} src={avatarSrc(p.person?.avatar ?? "star")} alt="" />}
      <span className={c.tag}>{!p.mic && <img src={icon("mic-off")} alt="Muted" />}{p.person?.name ?? "Someone"}{p.screen ? " · sharing" : ""}{!stream ? " · connecting…" : ""}</span>
    </div>
  );
}
