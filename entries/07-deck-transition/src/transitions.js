/* transitions.js — 节拍与场景两级状态机
 *
 * 行为来自 The Last Boring Slide 的观察：advance() 先推进 beat，
 * beat 用尽才切场景。本文件是重新实现，不含原件的混淆代码。
 *
 * 关键约束：beat 与 scene 必须是两个独立索引。
 * 合并成一个计数器时，后退会直接跳回上一个场景，中间节拍消失。
 */

export function createDeck({ scenes, onRender }) {
  if (!scenes || !scenes.length) throw new Error("scenes is empty");

  const state = { si: 0, bi: 0, busy: false };
  let currentTr = scenes[0].enterWith || "fade";

  function emit(reason) {
    const scene = scenes[state.si];
    onRender?.({
      scene,
      sceneIndex: state.si,
      beatIndex: state.bi,
      beats: scene.beats || 1,
      transition: currentTr,
      reason
    });
  }

  function next() {
    if (state.busy) return null;
    const scene = scenes[state.si];

    /* 第一级：节拍没走完，只动 beat */
    if (state.bi < (scene.beats || 1) - 1) {
      state.bi += 1;
      emit("beat");
      return { type: "beat", beat: state.bi };
    }

    /* 第二级：节拍用尽，才换场景 */
    const target = (state.si + 1) % scenes.length;
    const withTr = scenes[target].enterWith || "fade";
    state.si = target;
    state.bi = 0;
    currentTr = withTr;
    emit("scene");
    return { type: "scene", scene: state.si, transition: withTr };
  }

  function back() {
    if (state.busy) return null;

    /* 后退同样先退 beat；只有 beat 为 0 时才退回上一场景的最后一拍 */
    if (state.bi > 0) {
      state.bi -= 1;
      emit("beat");
      return { type: "beat", beat: state.bi };
    }

    const target = (state.si - 1 + scenes.length) % scenes.length;
    state.si = target;
    state.bi = (scenes[target].beats || 1) - 1;
    currentTr = scenes[target].enterWith || "fade";
    emit("scene");
    return { type: "scene", scene: state.si, transition: currentTr };
  }

  return {
    next,
    back,
    get state() { return { ...state, transition: currentTr }; },
    setBusy(v) { state.busy = Boolean(v); },
    go(i, beat = 0) {
      state.si = ((i % scenes.length) + scenes.length) % scenes.length;
      state.bi = Math.min(beat, (scenes[state.si].beats || 1) - 1);
      emit("jump");
    }
  };
}

/* 播放一次转场：incoming 层加 .tr-<name>，动画结束提交内容。
 * duration 留一点余量，防止 animationend 被浏览器合并或丢失。 */
export function playTransition({ deck, incoming, name, duration = 900 }) {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      incoming.classList.remove("tr-" + name);
      deck.classList.remove("is-slam");
      resolve();
    };

    incoming.classList.add("tr-" + name);
    if (name === "slam") deck.classList.add("is-slam");

    incoming.addEventListener("animationend", finish, { once: true });
    window.setTimeout(finish, duration + 700);
  });
}
