import { emptyObject } from "../constants";
import defaults from "../defaults";
import { createDefaultView } from "../schema";

const initialState = {
  activeViewId: createDefaultView().meta.id,
  editor: null,
  isBuzy: false,
  isDirty: false,
  mapboxApiAccessToken: null,
  pendingFiles: null,
  readOnly: false,
  theme: null,
  ...defaults,
};

// eslint-disable-next-line default-param-last
export default (state = initialState, action) => {
  switch (action.type) {
    case "MICROREACT VIEWER/LOAD": {
      const nextState = {
        ...state,
        ...(action.payload.config || emptyObject),
        editor: initialState.editor,
        isBuzy: initialState.isBuzy,
        isDirty: action.payload.config?.isDirty ?? initialState.isDirty,
      };
      if (action.payload?.query?.ui === "edit") {
        nextState.editor = { mode: "edit" };
      }
      return nextState;
    }

    case "MICROREACT VIEWER/CONFIG": {
      return {
        ...state,
        ...(action.payload || emptyObject),
      };
    }

    default: {
      return state;
    }
  }
};
