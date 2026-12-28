export const AI_ADVOCAT_VOICE_VERSION="AI_ADVOCAT_VOICE_R4";
export const AI_ADVOCAT_VOICE_RESILIENCE_VERSION="AI_ADVOCAT_VOICE_RESILIENCE_R5";
const VOICE_CAPTURE_LIMIT_MS=45000;
const VOICE_UPLOAD_LIMIT_MS=90000;

export function voiceCloudRetryDelayMs(error,retryAfter,now=Date.now()){
  if(!["voice_transcription_capacity_exhausted","voice_transcription_provider_rate_limited","rate_limited"].includes(error)) return 0;
  const raw=String(retryAfter??"").trim();
  if(/^\d+$/.test(raw)&&Number(raw)>0) return Math.min(86400,Number(raw))*1000;
  if(error==="voice_transcription_capacity_exhausted"){
    const next=new Date(now);
    next.setUTCHours(24,0,0,0);
    return Math.max(1000,next.getTime()-now);
  }
  return 60000;
}

export function splitSpeechText(value,{maxChars=260,maxChunks=48}={}){
  const text=String(value||"")
    .replace(/https?:\/\/\S+/giu," линк ")
    .replace(/[\t ]+/g," ")
    .replace(/\n{3,}/g,"\n\n")
    .trim();
  if(!text) return [];
  const sentences=text.split(/(?<=[.!?…:])\s+|\n+/u).map(x=>x.trim()).filter(Boolean);
  const chunks=[];
  for(const sentence of sentences){
    let rest=sentence;
    while(rest.length>maxChars && chunks.length<maxChunks){
      let cut=rest.lastIndexOf(" ",maxChars);
      if(cut<Math.floor(maxChars*0.55)) cut=maxChars;
      chunks.push(rest.slice(0,cut).trim());
      rest=rest.slice(cut).trim();
    }
    if(rest && chunks.length<maxChunks) chunks.push(rest);
    if(chunks.length>=maxChunks) break;
  }
  return chunks;
}

export function pickMacedonianVoice(voices=[]){
  const list=Array.isArray(voices)?voices:[];
  return list.find(v=>String(v?.lang||"").toLowerCase()==="mk-mk")
    || list.find(v=>String(v?.lang||"").toLowerCase().startsWith("mk"))
    || null;
}

export function pickVoiceForLanguage(voices=[],language="mk-MK"){
  const list=Array.isArray(voices)?voices:[];
  const target=String(language||"mk-MK").toLowerCase();
  if(target.startsWith("mk")) return pickMacedonianVoice(list);
  return list.find(v=>String(v?.lang||"").toLowerCase()===target)
    || list.find(v=>String(v?.lang||"").toLowerCase().startsWith(target.split("-")[0]))
    || null;
}

export function speechRecognitionErrorMessage(code){
  const key=String(code||"unknown").toLowerCase();
  const messages={
    "not-allowed":"Микрофонот е блокиран. Дозволете пристап до микрофонот во прелистувачот и обидете се повторно.",
    "service-not-allowed":"Speech service е блокиран од прелистувачот. Проверете ги browser permissions.",
    "audio-capture":"Не е пронајден достапен микрофон. Проверете го уредот и системските audio permissions.",
    "no-speech":"Не слушнав говор. Притиснете го микрофонот и зборувајте повторно.",
    "network":"Speech recognition сервисот моментално не е достапен. Можете да продолжите со пишување.",
    "aborted":"Диктирањето е запрено.",
    "language-not-supported":"Македонскиот говор не е поддржан од овој browser speech service."
  };
  return messages[key]||"Диктирањето не успеа. Проверете го микрофонот и browser permissions или продолжете со пишување.";
}

export function microphonePermissionErrorMessage(error){
  const name=String(error?.name||error||"unknown").toLowerCase();
  if(name==="notallowederror" || name==="permissiondeniederror" || name==="securityerror"){
    return "Микрофонот е блокиран. Кликнете на иконата за дозволи до адресата на страницата, изберете Allow/Дозволи за Microphone и обидете се повторно.";
  }
  if(name==="notfounderror" || name==="devicesnotfounderror"){
    return "Не е пронајден микрофон. Проверете дали микрофонот е поврзан и овозможен во Windows/уредот.";
  }
  if(name==="notreadableerror" || name==="trackstarterror"){
    return "Микрофонот постои, но не може да се отвори. Затворете друга апликација што можеби го користи и обидете се повторно.";
  }
  return "Микрофонот не можеше да се активира. Проверете ги browser и системските microphone permissions и обидете се повторно.";
}

function setButtonState(button,state){
  if(!button) return;
  button.dataset.voiceState=state;
  button.setAttribute("aria-pressed",state==="listening"||state==="speaking"?"true":"false");
  button.classList.remove("is-listening","is-speaking","is-requesting");
  if(state==="requesting"){
    button.classList.add("is-requesting");
    button.title="Се бара дозвола за микрофон…";
    button.setAttribute("aria-label","Се бара дозвола за микрофон");
  }else if(state==="processing"){
    button.classList.add("is-requesting");
    button.title="Се обработува гласовниот внес…";
    button.setAttribute("aria-label","Се обработува гласовниот внес");
  }else if(state==="listening"){
    button.classList.add("is-listening");
    button.title="Запри диктирање";
    button.setAttribute("aria-label","Запри диктирање");
  }else if(state==="speaking"){
    button.classList.add("is-speaking");
  }
}

export function createAIAdvokatVoiceRuntime(win=globalThis,{lang="mk-MK",transcriptionEndpoint="/api/voice/transcribe"}={}){
  const SpeechRecognitionCtor=win?.SpeechRecognition||win?.webkitSpeechRecognition||null;
  const synth=win?.speechSynthesis||null;
  const Utterance=win?.SpeechSynthesisUtterance||null;
  const mediaDevices=win?.navigator?.mediaDevices||null;
  const MediaRecorderCtor=win?.MediaRecorder||null;
  const recorderFallbackSupported=Boolean(mediaDevices?.getUserMedia&&MediaRecorderCtor&&win?.fetch);
  let activeMicrophoneSession=null;
  let speechGeneration=0;
  let activeSpeakButton=null;
  let microphonePermissionState="unknown";
  let browserRecognitionUnavailable=false;
  let recognitionLocale="";
  let cloudRetryAt=0;
  let cloudBlockedReason="";

  const setStatus=(status,value)=>{
    if(typeof status==="function") status(String(value||""));
    else if(status && "textContent" in status) status.textContent=String(value||"");
  };

  // Programmatic stop cancels rather than submitting stale audio.
  function stopRecognition(){
    activeMicrophoneSession?.cancel();
  }

  async function ensureMicrophonePermission(status){
    if(win?.isSecureContext===false){
      setStatus(status,"Микрофонот бара безбедна HTTPS страница. Отворете ја официјалната HTTPS верзија на AI Advokat.");
      return false;
    }
    const permissions=win?.navigator?.permissions;
    if(!permissions?.query) return true;
    try{
      const permission=await permissions.query({name:"microphone"});
      microphonePermissionState=String(permission?.state||"unknown");
      if(microphonePermissionState==="denied"){
        setStatus(status,microphonePermissionErrorMessage({name:"NotAllowedError"}));
        return false;
      }
    }catch{
      microphonePermissionState="unknown";
    }
    return true;
  }

  function bindMicrophone({button,input,status,onTranscript,language}={}){
    if(!button||!input) return {supported:false,stop:()=>{}};
    button.hidden=false;
    button.type="button";
    if(!SpeechRecognitionCtor && !recorderFallbackSupported){
      button.disabled=true;
      button.title="Гласовното внесување не е поддржано од овој прелистувач.";
      button.setAttribute("aria-label","Гласовното внесување не е поддржано");
      setStatus(status,"Овој прелистувач нема Speech Recognition ниту безбеден audio-recording fallback. Пишувањето и гласното читање остануваат достапни.");
      return {supported:false,stop:()=>{}};
    }

    const dictationLabel=()=>{
      const locale=String(typeof language==="function"?language():language||lang||"mk-MK");
      return "Гласовно внесување · "+locale;
    };
    button.disabled=false;
    button.title=dictationLabel();
    button.setAttribute("aria-label",dictationLabel());
    button.setAttribute("aria-pressed","false");

    const commitTranscript=(finalText)=>{
      const text=String(finalText||"").trim();
      if(!text) return false;
      input.value=(String(input.value||"")+" "+text).trim();
      try{input.dispatchEvent(new win.Event("input",{bubbles:true}));}catch{}
      if(typeof onTranscript==="function") onTranscript(text);
      return true;
    };

    const cloudBlocked=()=>Date.now()<cloudRetryAt;
    const cloudMessage=()=>cloudBlockedReason==="voice_transcription_capacity_exhausted"
      ?"Дневната AI квота за серверско препознавање е исцрпена. Нема да испратиме нова снимка до обновувањето на квотата. Ако диктацијата на прелистувачот е недостапна, продолжете со пишување."
      :"Серверското препознавање е привремено ограничено. Почекајте или продолжете со пишување.";

    const start=async()=>{
      if(activeMicrophoneSession){
        if(activeMicrophoneSession.button===button && button.dataset.voiceState==="listening") activeMicrophoneSession.finish();
        return;
      }
      const locale=String(typeof language==="function"?language():language||lang||"mk-MK");
      if(locale!==recognitionLocale){
        recognitionLocale=locale;
        browserRecognitionUnavailable=false;
      }
      let stream=null,recorder=null,recognition=null,timer=null,controller=null;
      let committed=false,finishing=false;
      const session={button,finish:()=>{},cancel:()=>{}};
      activeMicrophoneSession=session;
      const current=()=>activeMicrophoneSession===session;
      const clearTimer=()=>{
        if(timer!==null){try{win.clearTimeout?.(timer);}catch{} timer=null;}
      };
      const stopStream=()=>{
        const owned=stream;stream=null;
        try{owned?.getTracks?.().forEach(track=>track.stop?.());}catch{}
      };
      const endSession=(cancel=false)=>{
        if(!current()) return;
        // Invalidate before stopping: stale events cannot change a new chat.
        activeMicrophoneSession=null;
        clearTimer();
        if(cancel){
          try{controller?.abort();}catch{}
          try{if(recognition){if(typeof recognition.abort==="function") recognition.abort();else recognition.stop?.();}}catch{}
          try{if(recorder&&recorder.state!=="inactive") recorder.stop();}catch{}
        }
        stopStream();
        setButtonState(button,"idle");
        button.title=dictationLabel();
        button.setAttribute("aria-label",dictationLabel());
      };
      session.cancel=()=>endSession(true);
      const fail=message=>{
        if(!current()) return;
        endSession(true);
        setStatus(status,message);
      };
      setButtonState(button,"requesting");
      if(!await ensureMicrophonePermission(status)){
        if(current()) endSession(true);
        return;
      }
      if(!current()) return;

      const startRecorderFallback=async()=>{
        if(cloudBlocked()){fail(cloudMessage());return;}
        setStatus(status,"Серверска диктација: јавниот говор ќе се испрати до Workers AI. Не диктирајте доверливи предмети. Снимката не се зачувува во апликацијата.");
        try{
          const acquired=await mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,channelCount:1}});
          if(!current()){
            try{acquired?.getTracks?.().forEach(track=>track.stop?.());}catch{}
            return;
          }
          stream=acquired;
          const preferred=["audio/webm;codecs=opus","audio/webm","audio/ogg;codecs=opus","audio/mp4"]
            .find(type=>MediaRecorderCtor.isTypeSupported?.(type))||"";
          recorder=new MediaRecorderCtor(stream,{...(preferred?{mimeType:preferred}:{}),audioBitsPerSecond:24000});
          const chunks=[];
          recorder.ondataavailable=event=>{if(current()&&event?.data?.size) chunks.push(event.data);};
          recorder.onerror=()=>fail("Снимањето не успеа. Проверете ги дозволите и микрофонот.");
          recorder.onstop=async()=>{
            if(!current()) return;
            finishing=true;
            clearTimer();
            stopStream();
            setButtonState(button,"processing");
            try{
              const blob=new (win.Blob||Blob)(chunks,{type:recorder.mimeType||"audio/webm"});
              if(!blob.size) throw new Error("empty_audio");
              if(blob.size>2*1024*1024) throw new Error("audio_too_large");
              const mime=String(blob.type||"audio/webm").split(";")[0].trim().toLowerCase();
              if(!["audio/webm","audio/ogg","audio/wav","audio/x-wav","audio/mp4","audio/mpeg"].includes(mime)) throw new Error("unsupported_audio_type");
              const Controller=win.AbortController||globalThis.AbortController;
              controller=new Controller();
              timer=win.setTimeout?.(()=>fail("Гласовниот сервис не одговори навреме. Не е добиен транскрипт; можете да продолжите со пишување."),VOICE_UPLOAD_LIMIT_MS)??null;
              setStatus(status,"🎙 Говорот е снимен. Се транскрибира преку Workers AI без складирање во апликацијата…");
              const response=await win.fetch(String(transcriptionEndpoint||"/api/voice/transcribe"),{
                method:"POST",
                headers:{"Content-Type":mime,"X-Voice-Language":locale},
                body:blob,signal:controller.signal,credentials:"omit",cache:"no-store"
              });
              if(!current()) return;
              const payload=await response.json().catch(()=>({}));
              if(!current()) return;
              if(!response.ok||payload?.ok!==true){
                const reason=String(payload?.error||"transcription_failed");
                const wait=voiceCloudRetryDelayMs(reason,response.headers?.get?.("Retry-After"));
                if(wait){cloudRetryAt=Date.now()+wait;cloudBlockedReason=reason;}
                throw new Error(reason);
              }
              const text=String(payload?.text||"").trim();
              if(!text) throw new Error("empty_transcript");
              endSession();
              commitTranscript(text);
              setStatus(status,"✓ Говорот е транскрибиран. Проверете го текстот пред правна употреба.");
            }catch(error){
              if(!current()) return;
              browserRecognitionUnavailable=false;
              const reason=String(error?.message||error||"");
              fail(cloudBlocked()
                ?cloudMessage()
                :reason==="voice_transcription_upstream_timeout"
                  ?"Гласовниот сервис не одговори навреме. Не е добиен транскрипт; можете да продолжите со пишување."
                  :reason==="audio_too_large"
                    ?"Снимката е предолга. Обидете се со пократко диктирање."
                    :reason==="empty_transcript"||reason==="empty_audio"
                      ?"Не е препознаен говор. Обидете се повторно."
                      :"Гласовната транскрипција не успеа. Не е добиен транскрипт; можете да продолжите со пишување.");
            }
          };
          session.finish=()=>{
            if(!current()||finishing) return;
            finishing=true;clearTimer();
            setButtonState(button,"processing");
            try{if(recorder.state!=="inactive") recorder.stop();else fail("Нема активна снимка.");}
            catch{fail("Снимањето не можеше безбедно да се запре.");}
          };
          recorder.start(250);
          if(!current()||finishing) return;
          setButtonState(button,"listening");
          setStatus(status,"🎙 Микрофонот е активен — зборувајте. Притиснете повторно за стоп. Серверската транскрипција користи Workers AI.");
          timer=win.setTimeout?.(()=>session.finish(),VOICE_CAPTURE_LIMIT_MS)??null;
        }catch(error){if(current()) fail(microphonePermissionErrorMessage(error));}
      };

      // A new click can retry native speech if the server is blocked.
      // Do not automatically start a recording after a browser error.
      if(!SpeechRecognitionCtor || (browserRecognitionUnavailable && recorderFallbackSupported && !cloudBlocked())){
        if(!recorderFallbackSupported){fail("Гласовното внесување не е поддржано.");return;}
        return startRecorderFallback();
      }
      try{
        const rec=new SpeechRecognitionCtor();
        recognition=rec;
        rec.lang=locale;
        rec.continuous=false;
        rec.interimResults=true;
        rec.maxAlternatives=1;
        let local=false;
        // Use an already available language pack only. No automatic install.
        if("processLocally" in rec && typeof SpeechRecognitionCtor.available==="function"){
          try{
            const availability=await SpeechRecognitionCtor.available({langs:[locale],processLocally:true});
            if(!current()) return;
            if(availability==="available"){rec.processLocally=true;local=true;}
          }catch{}
        }
        if(!current()) return;
        session.finish=()=>{
          if(!current()||finishing) return;
          finishing=true;
          setButtonState(button,"processing");
          try{if(typeof rec.stop==="function") rec.stop();else rec.abort?.();}
          catch{fail("Диктирањето не можеше да се запре.");}
        };
        rec.onstart=()=>{
          if(!current()) return;
          microphonePermissionState="granted";
          setButtonState(button,"listening");
          setStatus(status,"🎙 Микрофонот е активен · "+locale+(local?" · локално препознавање":" · препознавање преку прелистувачот")+" — зборувајте.");
        };
        rec.onresult=event=>{
          if(!current()||committed) return;
          let finalText="",interim="";
          for(let i=event.resultIndex||0;i<(event.results?.length||0);i++){
            const part=String(event.results[i]?.[0]?.transcript||"").trim();
            if(!part) continue;
            if(event.results[i].isFinal) finalText+=(finalText?" ":"")+part;
            else interim+=(interim?" ":"")+part;
          }
          if(interim) setStatus(status,"🎙 Слушам: "+interim.slice(0,120));
          if(finalText){
            committed=true;
            browserRecognitionUnavailable=false;
            commitTranscript(finalText);
            if(current()) setStatus(status,"✓ Диктирањето е внесено. Проверете го текстот пред правна употреба.");
          }
        };
        rec.onerror=event=>{
          if(!current()) return;
          const error=String(event?.error||"unknown");
          if(error==="not-allowed") microphonePermissionState="denied";
          if(["network","language-not-supported","service-not-allowed"].includes(error)&&recorderFallbackSupported){
            browserRecognitionUnavailable=true;
            fail(cloudBlocked()?cloudMessage():"Гласовниот сервис на прелистувачот е недостапен. Притиснете повторно на микрофонот за снимање со дозвола и серверска транскрипција; не диктирајте доверливи предмети.");
          }else fail(speechRecognitionErrorMessage(error));
        };
        rec.onend=()=>{
          if(!current()) return;
          endSession();
          if(!committed) setStatus(status,"Микрофонот е запрен. Притиснете 🎙 за ново гласовно внесување.");
        };
        setStatus(status,local
          ?"🎙 Се вклучува локалното препознавање на уредот…"
          :"🎙 Се вклучува диктацијата. Прелистувачот може да користи свој онлајн сервис; не диктирајте доверливи предмети. Ако се побара дозвола, изберете Allow / Дозволи.");
        rec.start();
        if(current()) timer=win.setTimeout?.(()=>fail("Диктирањето е запрено поради истечено време. Обидете се повторно."),VOICE_CAPTURE_LIMIT_MS+5000)??null;
      }catch(error){if(current()) fail(microphonePermissionErrorMessage(error));}
    };

    button.addEventListener("click",start);
    return {supported:true,stop:stopRecognition};
  }

  function stopSpeaking(){
    speechGeneration++;
    try{synth?.cancel?.();}catch{}
    if(activeSpeakButton){
      activeSpeakButton.textContent="🔊 Прочитај";
      activeSpeakButton.title="Прочитај го AI одговорот";
      activeSpeakButton.setAttribute("aria-label","Прочитај го AI одговорот");
      setButtonState(activeSpeakButton,"idle");
      activeSpeakButton=null;
    }
  }

  function speak(text,{button,status,langOverride=lang,onComplete=null,onError=null}={}){
    if(!synth||!Utterance){
      setStatus(status,"Гласното читање не е поддржано од овој прелистувач.");
      if(typeof onError==="function") onError(new Error("speech_output_unsupported"));
      return false;
    }
    if(button && activeSpeakButton===button && button.dataset.voiceState==="speaking"){
      stopSpeaking();
      setStatus(status,"Гласното читање е запрено.");
      return true;
    }

    stopSpeaking();
    const chunks=splitSpeechText(text);
    if(!chunks.length) return false;
    const generation=++speechGeneration;
    const effectiveLang=String(langOverride||lang||"mk-MK");
    activeSpeakButton=button||null;
    if(button){
      button.textContent="■ Стоп";
      button.title="Запри гласно читање";
      button.setAttribute("aria-label","Запри гласно читање");
      setButtonState(button,"speaking");
    }
    setStatus(status,effectiveLang.toLowerCase().startsWith("en")
      ?"🔊 AI Advokat is reading the answer in English."
      :"🔊 AI Advokat го чита одговорот на македонски.");

    const voices=typeof synth.getVoices==="function"?synth.getVoices():[];
    const selectedVoice=pickVoiceForLanguage(voices,effectiveLang);
    let index=0;
    const next=()=>{
      if(generation!==speechGeneration) return;
      if(index>=chunks.length){
        if(button){
          button.textContent="🔊 Прочитај";
          button.title="Прочитај го AI одговорот";
          button.setAttribute("aria-label","Прочитај го AI одговорот");
          setButtonState(button,"idle");
        }
        if(activeSpeakButton===button) activeSpeakButton=null;
        setStatus(status,effectiveLang.toLowerCase().startsWith("en")
          ?"✓ English voice playback finished."
          :"✓ Гласното читање заврши.");
        if(typeof onComplete==="function") onComplete();
        return;
      }
      const utter=new Utterance(chunks[index++]);
      utter.lang=effectiveLang;
      if(selectedVoice) utter.voice=selectedVoice;
      utter.rate=1;
      utter.pitch=1;
      utter.volume=1;
      utter.onend=next;
      utter.onerror=event=>{
        if(generation!==speechGeneration) return;
        const error=new Error(String(event?.error||"speech_output_error"));
        if(typeof onError==="function") onError(error);
        stopSpeaking();
        setStatus(status,"Гласното читање беше прекинато"+(event?.error?" ("+event.error+")":"")+".");
      };
      try{synth.speak(utter);}
      catch(error){
        if(typeof onError==="function") onError(error);
        stopSpeaking();
        setStatus(status,"Гласното читање не можеше да се стартува.");
      }
    };
    next();
    return true;
  }

  function bindSpeakButton({button,text,status,language}={}){
    if(!button) return {supported:false};
    if(!synth||!Utterance){
      button.disabled=true;
      button.title="Гласното читање не е поддржано од овој прелистувач.";
      return {supported:false};
    }
    button.disabled=false;
    button.textContent="🔊 Прочитај";
    button.title="Прочитај го AI одговорот";
    button.setAttribute("aria-label","Прочитај го AI одговорот");
    button.addEventListener("click",()=>speak(
      typeof text==="function"?text():text,
      {button,status,langOverride:typeof language==="function"?language():language||lang}
    ));
    return {supported:true};
  }

  async function saveSpokenAudio(text,{status,language=lang,filename="AI-Advokat-voice.webm"}={}){
    const MediaRecorderCtor=win?.MediaRecorder||null;
    const MediaStreamCtor=win?.MediaStream||null;
    if(!mediaDevices?.getDisplayMedia||!MediaRecorderCtor||!MediaStreamCtor){
      setStatus(status,"Зачувување аудио не е поддржано од овој прелистувач. Користете Chrome/Edge на компјутер.");
      return {ok:false,reason:"capture_unsupported"};
    }
    let capture=null;
    let recorder=null;
    let timeoutId=null;
    try{
      setStatus(status,'💾 Изберете го тековниот browser tab и вклучете “Share tab audio”.');
      capture=await mediaDevices.getDisplayMedia({
        video:{displaySurface:"browser"},
        audio:true,
        preferCurrentTab:true,
        selfBrowserSurface:"include"
      });
      const audioTracks=capture.getAudioTracks?.()||[];
      if(!audioTracks.length){
        setStatus(status,'Нема споделен tab audio. Повторете и вклучете “Share tab audio”.');
        capture.getTracks?.().forEach(track=>track.stop?.());
        return {ok:false,reason:"no_audio_track"};
      }
      const audioStream=new MediaStreamCtor(audioTracks);
      const candidates=["audio/webm;codecs=opus","audio/webm"];
      const mimeType=candidates.find(type=>typeof MediaRecorderCtor.isTypeSupported==="function"&&MediaRecorderCtor.isTypeSupported(type))||"";
      const chunks=[];
      recorder=new MediaRecorderCtor(audioStream,mimeType?{mimeType}:{});
      const recorded=new Promise((resolve,reject)=>{
        recorder.ondataavailable=event=>{if(event.data?.size) chunks.push(event.data);};
        recorder.onerror=event=>reject(event?.error||new Error("audio_recording_failed"));
        recorder.onstop=()=>resolve(new win.Blob(chunks,{type:mimeType||"audio/webm"}));
      });
      recorder.start();
      timeoutId=win.setTimeout?.(()=>{try{if(recorder?.state!=="inactive") recorder.stop();}catch{}},180000);
      const started=speak(text,{
        status,
        langOverride:language,
        onComplete:()=>win.setTimeout?.(()=>{try{if(recorder?.state!=="inactive") recorder.stop();}catch{}},250),
        onError:()=>{try{if(recorder?.state!=="inactive") recorder.stop();}catch{}}
      });
      if(!started){
        try{recorder.stop();}catch{}
        throw new Error("speech_output_unavailable");
      }
      const blob=await recorded;
      if(!blob?.size) throw new Error("audio_recording_empty");
      const url=win.URL.createObjectURL(blob);
      const a=win.document.createElement("a");
      a.href=url;
      a.download=filename;
      a.rel="noopener";
      a.style.display="none";
      win.document.body.appendChild(a);
      a.click();
      a.remove();
      win.setTimeout?.(()=>win.URL.revokeObjectURL(url),1000);
      setStatus(status,"✓ Аудио-одговорот е зачуван локално.");
      return {ok:true,filename,size:blob.size,type:blob.type};
    }catch(error){
      const name=String(error?.name||"").toLowerCase();
      if(name==="notallowederror"||name==="aborterror"){
        setStatus(status,"Снимањето е откажано. За Save audio изберете го тековниот tab и Share tab audio.");
      }else{
        setStatus(status,"Аудио-снимањето не успеа. Проверете дали е избран тековниот tab со Share tab audio.");
      }
      return {ok:false,reason:String(error?.message||error||"recording_failed")};
    }finally{
      if(timeoutId) win.clearTimeout?.(timeoutId);
      try{capture?.getTracks?.().forEach(track=>track.stop?.());}catch{}
    }
  }

  function bindMicrophoneRecorder({startButton,stopButton,downloadButton,status,filename="AI-Advokat-microphone.webm",maxDurationMs=120000}={}){
    if(!startButton||!stopButton||!downloadButton) return {supported:false,stop:()=>{}};
    const supported=Boolean(mediaDevices?.getUserMedia&&MediaRecorderCtor);
    // Local recording owns each stream until it is stopped or cancelled.
    // Permission can resolve after cancellation or after a newer recording starts.
    let active=null;
    let lastBlob=null;
    const current=session=>active===session;
    const release=owned=>{
      try{owned?.getTracks?.().forEach(track=>track.stop?.());}catch{}
    };
    const clearTimer=session=>{
      if(session.timer!==null){try{win.clearTimeout?.(session.timer);}catch{} session.timer=null;}
    };
    const cleanup=session=>{
      clearTimer(session);
      const owned=session.stream;session.stream=null;release(owned);
    };
    const setIdle=()=>{
      startButton.disabled=!supported;
      stopButton.disabled=true;
    };
    const discard=(session,message)=>{
      if(!current(session)) return;
      // Invalidate before recorder.stop(), so any queued callback is stale.
      active=null;
      cleanup(session);
      try{if(session.recorder&&session.recorder.state!=="inactive") session.recorder.stop();}catch{}
      lastBlob=null;downloadButton.disabled=true;setIdle();
      if(message) setStatus(status,message);
    };
    const stop=()=>{
      const session=active;
      if(!session) return;
      if(session.phase==="requesting"){
        discard(session,"Локалното снимање е откажано.");
        return;
      }
      if(session.phase!=="recording") return;
      session.phase="finalizing";
      clearTimer(session);
      stopButton.disabled=true;
      try{
        if(session.recorder?.state!=="inactive") session.recorder.stop();
        else discard(session,"Нема активна снимка.");
      }catch{discard(session,"Снимањето не можеше безбедно да се запре.");}
    };

    startButton.type="button";
    stopButton.type="button";
    downloadButton.type="button";
    startButton.disabled=!supported;
    stopButton.disabled=true;
    downloadButton.disabled=true;

    if(!supported){
      setStatus(status,"Локалното снимање бара browser со MediaRecorder и дозвола за микрофон.");
      return {supported:false,stop};
    }

    // Closing/navigating away discards incomplete audio and releases the device.
    win.addEventListener?.("pagehide",()=>{
      if(active) discard(active);
      lastBlob=null;downloadButton.disabled=true;
    });

    startButton.addEventListener("click",async()=>{
      if(active) return;
      const session={phase:"requesting",stream:null,recorder:null,chunks:[],timer:null};
      active=session;
      lastBlob=null;
      startButton.disabled=true;
      stopButton.disabled=false;
      downloadButton.disabled=true;
      setStatus(status,"Се бара дозвола за локално снимање…");
      try{
        const acquired=await mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,channelCount:1}});
        if(!current(session)){release(acquired);return;}
        session.stream=acquired;
        const preferred=MediaRecorderCtor.isTypeSupported?.("audio/webm;codecs=opus")
          ?"audio/webm;codecs=opus"
          :(MediaRecorderCtor.isTypeSupported?.("audio/webm")?"audio/webm":"");
        const recorder=preferred?new MediaRecorderCtor(acquired,{mimeType:preferred}):new MediaRecorderCtor(acquired);
        session.recorder=recorder;
        recorder.ondataavailable=event=>{if(current(session)&&event?.data?.size) session.chunks.push(event.data);};
        recorder.onerror=()=>discard(session,"Снимањето не успеа. Проверете ја дозволата за микрофон.");
        recorder.onstop=()=>{
          if(!current(session)) return;
          cleanup(session);
          active=null;
          const chunks=session.chunks;
          lastBlob=new Blob(chunks,{type:recorder.mimeType||"audio/webm"});
          setIdle();
          downloadButton.disabled=!lastBlob.size;
          setStatus(status,lastBlob.size
            ?"✓ Снимката е подготвена. Притиснете „💾 Преземи снимка“."
            :"Снимката е празна. Обидете се повторно.");
        };
        recorder.start(250);
        if(!current(session)) return;
        session.phase="recording";
        setStatus(status,"⏺ Се снима локално. Притиснете „■ Стоп“ кога ќе завршите.");
        session.timer=win.setTimeout?.(()=>{if(current(session)) stop();},Math.max(5000,Number(maxDurationMs)||120000))??null;
      }catch(error){if(current(session)) discard(session,microphonePermissionErrorMessage(error));}
    });

    stopButton.addEventListener("click",stop);

    downloadButton.addEventListener("click",()=>{
      if(!lastBlob?.size) return;
      const url=win.URL?.createObjectURL?.(lastBlob);
      if(!url) return;
      const a=win.document?.createElement?.("a");
      if(!a) return;
      a.href=url;
      a.download=typeof filename==="function"?filename():String(filename||"AI-Advokat-microphone.webm");
      a.style.display="none";
      win.document?.body?.appendChild?.(a);
      try{a.click();}finally{
        a.remove?.();
        win.setTimeout?.(()=>win.URL?.revokeObjectURL?.(url),1000);
      }
      setStatus(status,"💾 Снимката е преземена локално.");
    });

    return {supported:true,stop,getLastBlob:()=>lastBlob};
  }

  function bindSaveAudioButton({button,text,status,language,filename}={}){
    if(!button) return {supported:false};
    const supported=Boolean(mediaDevices?.getDisplayMedia&&win?.MediaRecorder&&win?.MediaStream);
    button.disabled=!supported;
    button.title=supported
      ?"Зачувај го прочитаниот AI одговор како локално аудио"
      :"Save audio бара Chrome/Edge со tab-audio capture.";
    button.setAttribute("aria-label","Зачувај го AI одговорот како аудио");
    if(supported) button.addEventListener("click",()=>saveSpokenAudio(
      typeof text==="function"?text():text,
      {
        status,
        language:typeof language==="function"?language():language||lang,
        filename:typeof filename==="function"?filename():filename||"AI-Advokat-voice.webm"
      }
    ));
    return {supported};
  }

  return Object.freeze({
    version:AI_ADVOCAT_VOICE_VERSION,
    resilienceVersion:AI_ADVOCAT_VOICE_RESILIENCE_VERSION,
    capabilities:Object.freeze({
      dictation:Boolean(SpeechRecognitionCtor||recorderFallbackSupported),
      speechOutput:Boolean(synth&&Utterance),
      audioSave:Boolean(mediaDevices?.getDisplayMedia&&win?.MediaRecorder&&win?.MediaStream),
      browserSpeechRecognition:Boolean(SpeechRecognitionCtor),
      workersAITranscriptionFallback:Boolean(recorderFallbackSupported),
      onDeviceRecognitionFeature:Boolean(typeof SpeechRecognitionCtor?.available==="function"),
      languages:Object.freeze(["mk-MK","en-US"]),
      language:lang,
      transcriptionEndpoint:String(transcriptionEndpoint||"/api/voice/transcribe")
    }),
    bindMicrophone,
    bindSpeakButton,
    bindSaveAudioButton,
    bindMicrophoneRecorder,
    saveSpokenAudio,
    speak,
    stopSpeaking,
    stopRecognition
  });
}
