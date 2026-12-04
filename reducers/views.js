import { createDefaultView } from "../schema";

const initialState = [ createDefaultView() ];

// eslint-disable-next-line default-param-last
export default (state = initialState, action) => {
  switch (action.type) {
    case "MICROREACT VIEWER/ADD VIEW": {
      return [ action.payload, ...state ];
    }

    case "MICROREACT VIEWER/LOAD": {
      return action.payload.views || initialState;
    }

    case "MICROREACT VIEWER/SET VIEWS LIST": {
      return action.payload;
    }

    case "MICROREACT VIEWER/UPDATE VIEW": {
      return state.map((view) => (
        view.meta.id === action.payload.meta.id ? { ...action.payload, default: view.default } : view
      ));
    }

    case "MICROREACT VIEWER/SET DEFAULT VIEW": {
      if (!state.some((view) => view.meta.id === action.payload.meta.id)) {
        return state;
      }
      return state.map((view) => ({ ...view, default: view.meta.id === action.payload.meta.id }));
    }

    default: {
      return state;
    }
  }
};
