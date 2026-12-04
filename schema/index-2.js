const equal = require("fast-deep-equal");

const schemaUrl = "https://microreact.org/schema/v1.json";

const viewSections = [
  "charts", "filters", "layout", "maps", "matrices", "networks", "notes",
  "panes", "query", "slicers", "styles", "tables", "timelines", "trees", "ui",
];

const emptyViewState = Object.fromEntries(viewSections.map((section) => [ section, {} ]));

const fileReferenceSections = ["datasets", "matrices", "networks", "tables", "trees"];

function createDefaultView() {
  return {
    default: true,
    meta: { id: "main", name: "Default View" },
  };
}

function getViewState(source) {
  const view = {};
  for (const section of viewSections) {
    if (source[section] !== undefined) {
      view[section] = source[section];
    }
  }
  return view;
}

function defaultView(project) {
  return Array.isArray(project.views) ? project.views.find((view) => view?.default === true) : undefined;
}

function isLegacyProject(project) {
  if (Array.isArray(project.views) && project.views.some((view) => Object.hasOwn(view ?? {}, "default"))) {
    return false;
  }
  return (
    !Object.hasOwn(project, "views")
    || viewSections.some((section) => Object.hasOwn(project, section))
    || (Array.isArray(project.views) && project.views.some((view) => (
      view && ["isDefault", "datasets", "files"].some((section) => Object.hasOwn(view, section))
    )))
  );
}

function remapFileReferences(source, fileIds) {
  if (!fileIds.size) {
    return source;
  }

  const target = { ...source };
  for (const section of fileReferenceSections) {
    if (source[section]) {
      target[section] = Object.fromEntries(
        Object.entries(source[section]).map(([ key, entry ]) => (
          [ key, fileIds.has(entry?.file) ? { ...entry, file: fileIds.get(entry.file) } : entry ]
        )),
      );
    }
  }
  if (source.maps) {
    target.maps = Object.fromEntries(
      Object.entries(source.maps).map(([ key, map ]) => (
        [
          key,
          fileIds.has(map?.geodata?.file)
            ? { ...map, geodata: { ...map.geodata, file: fileIds.get(map.geodata.file) } }
            : map,
        ]
      )),
    );
  }
  return target;
}

function fileReferences(source) {
  const references = [];
  for (const section of fileReferenceSections) {
    for (const [ key, value ] of Object.entries(source[section] ?? {})) {
      if (value?.file) {
        references.push({ id: value.file, path: [ section, key, "file" ] });
      }
    }
  }
  for (const [ key, map ] of Object.entries(source.maps ?? {})) {
    if (map?.geodata?.file) {
      references.push({ id: map.geodata.file, path: [ "maps", key, "geodata", "file" ] });
    }
  }
  return references;
}

function availableId(id, isAvailable) {
  let candidate = id;
  let suffix = 1;
  while (!isAvailable(candidate)) {
    candidate = `${id}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

function addLegacyFiles(files, viewFiles) {
  const fileIds = new Map();
  for (const [ id, file ] of Object.entries(viewFiles ?? {})) {
    const descriptor = { ...file, id };
    if (files.has(id) && equal(files.get(id), descriptor)) {
      continue;
    }
    const nextId = availableId(id, (candidate) => (
      !files.has(candidate)
      && (candidate === id || !Object.hasOwn(viewFiles, candidate))
    ));
    files.set(nextId, { ...descriptor, id: nextId });
    if (nextId !== id) {
      fileIds.set(id, nextId);
    }
  }
  return fileIds;
}

function sameDatasets(left, right) {
  const clean = (datasets) => Object.entries(datasets ?? {}).map(([ id, dataset ]) => {
    const descriptor = { ...dataset };
    if (descriptor.id === id) {
      delete descriptor.id;
    }
    return [ id, descriptor ];
  });
  return equal(clean(left), clean(right));
}

function prepareLegacyProject(project) {
  const files = new Map(
    Object.entries(project.files ?? {}).map(([ id, file ]) => [ id, { ...file, id } ]),
  );
  const legacyViews = Array.isArray(project.views) ? project.views.filter(Boolean) : [];
  const reservedIds = new Set(legacyViews.map((view) => view.meta?.id));
  const usedIds = new Set();
  const root = createDefaultView();
  root.meta.id = availableId(root.meta.id, (id) => !reservedIds.has(id));
  usedIds.add(root.meta.id);

  const selected = legacyViews.findIndex((view) => view.isDefault === true);
  const { image = project.image, size, ...meta } = project.meta ?? {};
  const datasets = project.datasets ?? {};
  const views = [
    {
      ...getViewState(project),
      ...root,
      meta: { ...root.meta, ...(selected >= 0 && { name: "Original View" }), image, size },
      default: selected === -1,
      datasets,
    },
    ...legacyViews.map((view, index) => {
      const originalId = view.meta?.id;
      const id = availableId(originalId || "view", (candidate) => (
        !usedIds.has(candidate)
        && (candidate === originalId || !reservedIds.has(candidate))
      ));
      usedIds.add(id);
      return remapFileReferences(
        {
          ...getViewState(view),
          default: index === selected,
          meta: { name: "Unnamed View", ...view.meta, id },
          datasets: view.datasets ?? {},
        },
        addLegacyFiles(files, view.files),
      );
    }),
  ];

  const hasDatasetConflict = views.some((view) => !sameDatasets(view.datasets, datasets));
  return {
    schema: schemaUrl,
    meta,
    files: Object.fromEntries(files),
    datasets,
    views: hasDatasetConflict
      ? views
      : views.map(({ datasets: _, ...view }) => view),
  };
}

function projectWithViews(project) {
  return (!project.schema || project.schema === schemaUrl) && isLegacyProject(project)
    ? prepareLegacyProject(project)
    : project;
}

function upgradeProject(project) {
  const upgraded = projectWithViews(project);
  return Array.isArray(upgraded.views) && upgraded.views.some((view) => view && Object.hasOwn(view, "datasets"))
    ? project
    : upgraded;
}

function toProjectDocument({ meta, files, datasets, views }) {
  if (views.some((view) => Object.hasOwn(view, "datasets") && !sameDatasets(view.datasets, datasets))) {
    throw new Error("This project has saved views with different dataset definitions. Use the same datasets and joins in every view before saving this project.");
  }
  const projectMeta = { ...meta };
  delete projectMeta.image;
  delete projectMeta.size;
  return {
    schema: schemaUrl,
    meta: projectMeta,
    files,
    datasets,
    views: views.map((view) => ({
      ...getViewState(view),
      meta: view.meta,
      ...(view.default && { default: true }),
    })),
  };
}

module.exports = upgradeProject;
module.exports.schemaUrl = schemaUrl;
module.exports.version = 1;
module.exports.createDefaultView = createDefaultView;
module.exports.getViewState = getViewState;
module.exports.emptyViewState = emptyViewState;
module.exports.defaultView = defaultView;
module.exports.isLegacyProject = isLegacyProject;
module.exports.remapFileReferences = remapFileReferences;
module.exports.fileReferences = fileReferences;
module.exports.projectWithViews = projectWithViews;
module.exports.upgradeProject = upgradeProject;
module.exports.toProjectDocument = toProjectDocument;
