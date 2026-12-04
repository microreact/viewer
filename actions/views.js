import { generateHashId } from "../utils/hash";
import { getPresentState } from "../utils/state";
import { defaultView } from "../schema";

import { captureView, loadView } from "./ui";

export function createNewView() {
  return async (dispatch, getState) => {
    const snapshot = await dispatch(captureView());
    const state = getPresentState(getState());
    let id = generateHashId();
    while (!id || state.views.some((view) => view.meta.id === id)) {
      id = generateHashId();
    }
    return dispatch({
      type: "MICROREACT VIEWER/ADD VIEW",
      payload: {
        ...snapshot,
        ...(state.views.some((view) => "datasets" in view) && { datasets: state.datasets }),
        meta: { ...snapshot.meta, id, name: "Unnamed View" },
      },
      label: "Project: Add view",
    });
  };
}

export function setViewsList(viewsList) {
  return {
    type: "MICROREACT VIEWER/SET VIEWS LIST",
    payload: viewsList,
  };
}

export function deleteView(viewDocument) {
  return (dispatch, getState) => {
    const state = getPresentState(getState());
    if (state.views.length <= 1) {
      return undefined;
    }
    const remaining = state.views.filter((view) => view.meta.id !== viewDocument.meta.id);
    if (!defaultView({ views: remaining })) {
      remaining[0] = { ...remaining[0], default: true };
    }

    const label = "Project: Delete view";
    if (state.config.activeViewId === viewDocument.meta.id) {
      return dispatch(loadView(defaultView({ views: remaining }), { views: remaining, label, isDirty: true }));
    }
    return dispatch({ ...setViewsList(remaining), label });
  };
}

export function renameView(viewDocument, name) {
  return {
    type: "MICROREACT VIEWER/UPDATE VIEW",
    label: "Project: Rename view",
    payload: {
      ...viewDocument,
      meta: {
        ...viewDocument.meta,
        name,
      },
    },
  };
}

export function resaveView(view) {
  return async (dispatch, getState) => {
    const snapshot = await dispatch(captureView());
    const state = getPresentState(getState());
    return dispatch({
      type: "MICROREACT VIEWER/UPDATE VIEW",
      payload: {
        ...snapshot,
        ...("datasets" in view && { datasets: state.datasets }),
        meta: { ...view.meta, ...snapshot.meta },
      },
      label: "Project: Update view",
    });
  };
}

export function setDefaultView(viewDocument) {
  return {
    type: "MICROREACT VIEWER/SET DEFAULT VIEW",
    payload: viewDocument,
  };
}
