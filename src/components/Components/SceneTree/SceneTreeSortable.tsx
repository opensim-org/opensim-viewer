import React, { useEffect, useState, useRef, forwardRef, useImperativeHandle } from 'react';

import SortableTree, { changeNodeAtPath } from '@nosferatu500/react-sortable-tree';
import FileExplorerTheme from '@nosferatu500/theme-file-explorer';
import '@nosferatu500/react-sortable-tree/style.css';

import {  Menu, MenuItem, Dialog, DialogTitle, DialogActions, Button, IconButton, useTheme, Theme, alpha} from '@mui/material';

import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import PersonIcon from '@mui/icons-material/Person';
import FolderIcon from '@mui/icons-material/Folder';
import AddIcon from '@mui/icons-material/Add';
import LightbulbIcon from '@mui/icons-material/Lightbulb';
import ThreeDRotationIcon from '@mui/icons-material/ThreeDRotation';
import PublicIcon from '@mui/icons-material/Public';
import GridOnIcon from '@mui/icons-material/GridOn';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import TripodIcon from '../TripodIcon';
import SaveTwoToneIcon from '@mui/icons-material/SaveTwoTone';
import FileOpenTwoToneIcon from '@mui/icons-material/FileOpenTwoTone';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import InfoDialog from '../Dialogs/InfoDialog';

import ViewInAr from '@mui/icons-material/ViewInAr';
import PanoramaIcon from '@mui/icons-material/Panorama';

import { mergeTreeWithScene } from '../../../helpers/sceneToTree';
import { useModelContext } from '../../../state/ModelUIStateContext';
import { ModelUIState } from '../../../state/ModelUIState';

import NodeSettingsPanel from "./NodeSettingsPanel";
import { saveAs } from 'file-saver';

import './SceneTreeSortable.css';

import { DirectionalLightHelper,
  SpotLightHelper,
  PointLightHelper,
  CameraHelper,
  Object3D,
  PerspectiveCamera,
  Matrix4,
  Vector3
} from 'three';
import { observer } from 'mobx-react';
import SaveSceneSettingsDialog from '../Dialogs/SaveSceneSettings';
import { OpenSimControlHandle } from '../OpenSimControl';

const PANEL_WIDTH = 300;

interface SceneTreeSortableProps {
  scene: THREE.Scene | null;
  camera: THREE.Camera | null;
  controls: OpenSimControlHandle | null;
  height: string;
  onAddCameraClick?: (node: any) => void;
  onAddLightClick?: (node: any) => void;
  setTransformTargetFunction?: (func: any) => void;
  onWidthChange?: (w: number) => void;
}

export interface SceneTreeSortableHandle {
  getWidth: () => number;
  open: () => void;
  close: () => void;
  selectedNode: () => any;
}

const iconMap: Record<string, JSX.Element> = {
  scene: <PanoramaIcon />,
  model: <PersonIcon />,
  group: <FolderIcon />,
  camera: <TripodIcon />,
  light: <LightbulbIcon />,
  axes: <ThreeDRotationIcon />,
  wcs: <ThreeDRotationIcon />,
  skySphere: <PublicIcon />,
  floor: <GridOnIcon />,
  body: <PersonIcon />,
  unknown: <HelpOutlineIcon />,
  addCameraButton: <> </>,
  addLightButton: <> </>,
  modelComponent: <ViewInAr />
};


export function createTempHelper(node:any, scene: THREE.Scene | null, uiState?: ModelUIState) {
  let helper: Object3D | null = null;

  switch (node.type) {
    case "DirectionalLight":
      helper = new DirectionalLightHelper(node, 0.5);
      break;
    case "SpotLight":
      helper = new SpotLightHelper(node);
      break;
    case "PointLight":
      helper = new PointLightHelper(node, 0.5);
      break;
    case "PerspectiveCamera":
    case "OrthographicCamera":
    case "Camera":
      helper = new CameraHelper(node);
      break;

    default:
      return null;
  }

  if (helper) {
    helper.name = "temp_helper";

    const isVisible = uiState ? uiState.visibleHelpers : true;
    helper.visible = isVisible;
    helper.traverse((child) => {
      child.visible = isVisible;
    });

    scene?.add(helper);
  }

  return helper;
}

export function removeTempHelper(scene: THREE.Scene | null) {
    const helper = scene?.getObjectByName("temp_helper");
    if (helper && helper.parent) {
      helper.parent.remove(helper);
    }
}

export function updateTempHelperVisibility(scene: THREE.Scene | null, visible: boolean) {
  const helper = scene?.getObjectByName("temp_helper");
  if (helper) {
    helper.visible = visible;
    helper.traverse((child) => {
      child.visible = visible;
    });
  }
}

function applyTreeToScene(tree: any[], scene: THREE.Scene) {
  const applyNode = (node: any, parent: THREE.Object3D) => {
    const object = node.object3D;
    if (!object) return;

    if (object.parent && object.parent !== parent) object.parent.remove(object);
    if (object.parent !== parent) parent.add(object);

    node.children?.forEach((child: any) => applyNode(child, object));
  };

  tree.forEach((node) => applyNode(node, scene));
}

export const SceneTreeSortable = forwardRef<SceneTreeSortableHandle, SceneTreeSortableProps>(
  ({
      scene,
      camera,
      controls,
      height,
      onAddCameraClick,
      onAddLightClick,
      setTransformTargetFunction,
      onWidthChange,
    },
    ref
  ) => {
    const theme = useTheme<Theme>();
    const uiState = useModelContext();

    const [treeData, setTreeData] = useState<any[]>([]);
    const [isOpen, setIsOpen] = useState(false);
    const [selectedPath, setSelectedPath] = useState<number[] | null>(null);
    const [settingsNode, setSettingsNode] = useState<any>(null);
    const [updateNodeFn, setUpdateNodeFn] = useState<((n: any) => void) | null>(null);

    const [contextMenu, setContextMenu] = useState<{ mouseX: number; mouseY: number; node: any; path: number[] } | null>(null);
    const [nodeToDelete, setNodeToDelete] = useState<{ node: any; path: number[] } | null>(null);
    const [isTripodInfoOpen, setTripodInfoOpen] = useState(false);
    const [isSaveSceneSettingsDialogOpen, setSaveSceneSettingsDialogOpen] = useState(false);
    const outerDivRef = useRef<HTMLDivElement>(null);

    const typesNotModifiable = ['skySphere', 'floor', 'axes', 'group', 'model', 'modelComponent', 'wcs'];

    useImperativeHandle(ref, () => ({
      getWidth: () => (isOpen ? PANEL_WIDTH : 0),
      open: () => setIsOpen(true),
      close: () => setIsOpen(false),
      selectedNode: () => settingsNode,
    }), [isOpen, settingsNode]);

    useEffect(() => {
      onWidthChange?.(isOpen ? PANEL_WIDTH : 0);
    }, [isOpen]);

    useEffect(() => {
      if (scene) {
        setTreeData((old) => mergeTreeWithScene(old, scene));
      } else {
        setTreeData((old) => mergeTreeWithScene(old, null));
      }
    }, [scene, camera, uiState.viewerState.sceneVersion]);

    // Update helper visibility
    useEffect(() => {
      if (scene) {
        updateTempHelperVisibility(scene, uiState.visibleHelpers);
      }
    }, [uiState.visibleHelpers, scene]);

    // Clear selection when panel closes
    useEffect(() => {
      if (!isOpen) {
        // Clear all selections and helpers
        setSelectedPath(null);
        setSettingsNode(null);
        //uiState.setSelected("");
        setTransformTargetFunction?.(null);
        removeTempHelper(scene);
      }
    }, [isOpen, scene, uiState, setTransformTargetFunction]);


    const handleSettingsClick = (node: any, path: number[]) => {
      setSettingsNode(node);

      const updateNode = (updatedNode: any) => {
        const newTree = changeNodeAtPath({
          treeData,
          path,
          getNodeKey: ({ treeIndex }) => treeIndex,
          newNode: updatedNode,
        });
        setTreeData(newTree);
        setSettingsNode(updatedNode);
      };

      setUpdateNodeFn(() => updateNode);
    };

    const handleVisibilityToggle = (node: any) => {
      node.object3D.visible = !node.object3D.visible;
      setTreeData([...treeData]);
    };

    const handleSaveTripods = () => {
      const json = uiState.viewerState.saveCamerasToJson();
      // query for file name and save
      const defaultName = "tripods.json";
      const fileName = window.prompt("Enter file name:", defaultName) || defaultName;
      saveAs(new Blob([JSON.stringify(json, null, 2)], { type: "application/json" }), fileName);
    };
    
    const handleLoadTripods = function() {
      // Create a file input element to select the JSON file
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.onchange = (event) => {
        const file = (event.target as HTMLInputElement).files?.[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (e) => {
            const json = e.target?.result;
            if (json) {
              uiState.viewerState.loadCamerasFromJson(JSON.parse(json as string));
            }
          };
          reader.readAsText(file);
        }
      };
      input.click();
    };

    const handleSaveSceneOptions  = () => {
      setSaveSceneSettingsDialogOpen(true);
    }

    const handleLoadSceneOptions = () => {
           const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.onchange = (event) => {
        const file = (event.target as HTMLInputElement).files?.[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (e) => {
            const json = e.target?.result;
            if (json) {
              const defaultCameraJson = JSON.parse(json as string).default_camera;
              const restoredCamera = new PerspectiveCamera();
              //restoredCamera.name = defaultCameraJson.object.name;
              //restoredCamera.uuid = defaultCameraJson.object.uuid;
              const matrix = new Matrix4().fromArray(defaultCameraJson.object.matrix);
              matrix.decompose(restoredCamera.position, restoredCamera.quaternion, restoredCamera.scale);
              camera?.copy(restoredCamera);
              const controlsTarget = new Vector3().fromArray(JSON.parse(json as string).camera_target);
              if (controls) {
                controls.setTarget(controlsTarget);
                controls.update();
              }
              const dolliesJson = JSON.parse(json as string).dolly_list;
              uiState.viewerState.loadDolliesFromJson(dolliesJson);
              const offsetsJson = JSON.parse(json as string).offsets;
              // apply offsets to models
              uiState.viewerState.applyModelOffsetsFromJson(scene!, offsetsJson);
            }
          };
          reader.readAsText(file);
        }
      };
      input.click();
    }
    const panelBg = alpha(theme.palette.background.paper, 0.9);

    return (
      <div
        ref={outerDivRef}
        style={{
          position: 'absolute',
          top: uiState.isGuiMode ? '0px' : '0px',
          right: 0,
          height,
          display: 'flex',
          flexDirection: 'row',
        }}
      >
        {/* Sliding Panel */}
        <div
          style={{
            width: isOpen ? PANEL_WIDTH : 0,
            overflow: 'hidden',
            height,
            backgroundColor: panelBg,
            padding: isOpen ? theme.spacing(1) : 0,
            transition: 'width 0.3s ease, padding 0.3s ease',
            boxShadow: isOpen ? (theme.shadows[4] as string) : 'none',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* Close Button */}
          {isOpen && (
            <IconButton
              onClick={() => {
                setIsOpen(false);
                // Immediate cleanup when manually closing
                setSelectedPath(null);
                setSettingsNode(null);
                uiState.setSelected("");
                setTransformTargetFunction?.(null);
                removeTempHelper(scene);
              }}
              style={{
                position: 'absolute',
                left: '-20px',
                top: '50%',
                transform: 'translateY(-50%)',
                zIndex: 10,
                background: panelBg,
                borderRadius: '50%',
                boxShadow: '0 0 4px rgba(0,0,0,0.3)',
              }}
              size="small"
            >
              <ChevronRightIcon />
            </IconButton>
          )}

          {/* Tree View + Settings */}
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
            <div style={{ flex: 1, overflow: 'auto' }}>
              <SortableTree
                treeData={treeData}
                onChange={(newData) => {
                  setTreeData(newData);
                  if (scene) applyTreeToScene(newData, scene);
                }}
                theme={FileExplorerTheme}
                canDrag={({ node }) => node.nodeType !== 'addCameraButton'}
                generateNodeProps={({ node, path }) => {
                  const isSelected = selectedPath?.join('.') === path.join('.');
                  const icon = iconMap[node.nodeType] || iconMap.unknown;

                  return {
                    style: isSelected ? { background: 'rgba(25,118,210,0.15)' } : undefined,
                    className: isSelected ? 'rst__rowSelected' : undefined,
                    onClick: (e: React.MouseEvent) => {
                      e.stopPropagation();

                      const isSameNode = selectedPath?.join('.') === path.join('.');

                      if (isSameNode) {
                        // Deselect
                        setSelectedPath(null);
                        setSettingsNode(null);
                        uiState.setSelected("");
                        setTransformTargetFunction?.(null);

                        // Remove current helper.
                        removeTempHelper(scene)
                      } else {
                        // Select new node
                        setSelectedPath(path);
                        setSettingsNode(node);

                        if (node.nodeType === 'camera') {
                          uiState.setSelected(node.uuid);
                        } else {
                          uiState.setSelected("");
                        }

                        // Only show transform target if the type is not excluded (e.g., for cameras and lights)
                        if (!typesNotModifiable.includes(node.nodeType))
                          setTransformTargetFunction?.(scene?.getObjectById(node.id));
                        else
                          setTransformTargetFunction?.(null);

                        if (!(node.type === "Group") && !(node.type === "AddButton") && !(node.title === "Model")) {
                          handleSettingsClick(node, path);
                        }

                        // Remove previous helper
                        removeTempHelper(scene)

                        // Create new helper.
                        createTempHelper(node.object3D, scene, uiState)
                      }
                    },
                    onContextMenu: (e: React.MouseEvent) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setSelectedPath(path);

                      setSettingsNode(node);
                      if (node.nodeType === 'camera')
                        uiState.setSelected(node.uuid);
                      else
                        uiState.setSelected("")

                      // Only show transform target if the type is not excluded (e.g., for cameras and lights)
                      if (!typesNotModifiable.includes(node.nodeType))
                        setTransformTargetFunction?.(scene?.getObjectById(node.id));
                      else
                        setTransformTargetFunction?.(null);

                      if (!(node.type === "Group") && !(node.type === "AddButton") && !(node.title === "Model")) {
                        handleSettingsClick(node, path)
                      }
                      setContextMenu({
                        mouseX: e.clientX - 2,
                        mouseY: e.clientY - 4,
                        node,
                        path,
                      });

                      // Remove previous helper
                      removeTempHelper(scene)

                      // Create new helper.
                      createTempHelper(node.object3D, scene, uiState)
                    },
                    icons: [icon],
                    title: (
                      <span style={{ marginLeft: 10, display: 'inline-flex', alignItems: 'center' }}>
                        {node.title}
                        {node.nodeType === 'camera' && (
                          <IconButton
                            size="small"
                            aria-label={`Delete Tripod ${node.title}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              removeTempHelper(scene);
                              // Check if the tripod is referenced in any camera dollies before deleting
                              const isReferenced = uiState.viewerState.checkTripodReferences(node.uuid);
                              if (isReferenced) {
                                setTripodInfoOpen(true);
                                return;
                              }
                              uiState.viewerState.deleteTripod(node.uuid);
                              if (settingsNode?.uuid === node.uuid) {
                                setSettingsNode(null);
                                setSelectedPath(null);
                                uiState.setSelected("");
                                setTransformTargetFunction?.(null);
                              }
                            }}
                            style={{ marginLeft: 8 }}
                          >
                            <DeleteOutlineIcon fontSize="small" />
                          </IconButton>
                        )}
                        {/* {node.subtitle && node.subtitle !== 'Group' && ` (${node.subtitle})`} */}
                        {node.title === 'WCS' && (
                          <IconButton size="small" onClick={(e) => { e.stopPropagation(); uiState.setShowGlobalFrame(!uiState.showGlobalFrame); }} style={{ marginLeft: 8 }}>
                            {node.object3D.visible ? <VisibilityIcon fontSize="small" /> : <VisibilityOffIcon fontSize="small" />}
                          </IconButton>
                        )}
                        {node.object3D && node.type !== 'Group' && node.title !== 'Scene' && node.nodeType !== 'camera' &&(
                          <IconButton size="small" onClick={(e) => { e.stopPropagation(); handleVisibilityToggle(node); }} style={{ marginLeft: 8 }}>
                            {node.object3D.visible ? <VisibilityIcon fontSize="small" /> : <VisibilityOffIcon fontSize="small" />}
                          </IconButton>
                        )}
                        {node.object3D && node.type === 'Group' && node.title === 'OpenSim Scene' && (
                         <IconButton size="small" style={{ marginLeft: 8 }}>
                            {<SaveTwoToneIcon fontSize="small" onClick={(e) => { e.stopPropagation(); handleSaveSceneOptions(); }} /> }
                            {<FileOpenTwoToneIcon fontSize="small" onClick={(e) => { e.stopPropagation(); handleLoadSceneOptions(); }} /> }
                          </IconButton>
                        )}
                        {node.object3D && node.title === 'Tripods' && (
                          <IconButton size="small" style={{ marginLeft: 8 }}>
                            {<SaveTwoToneIcon fontSize="small" onClick={(e) => { e.stopPropagation(); handleSaveTripods(); }} /> }
                            {<FileOpenTwoToneIcon fontSize="small" onClick={(e) => { e.stopPropagation(); handleLoadTripods(); }} /> }
                          </IconButton>
                        )}
                        {node.nodeType === 'addCameraButton' && (
                          <IconButton onClick={() => onAddCameraClick?.(true)}>
                            <AddIcon fontSize="small" />
                          </IconButton>
                        )}
                        {node.nodeType === 'addLightButton' && (
                          <IconButton onClick={() => onAddLightClick?.(true)}>
                            <AddIcon fontSize="small" />
                          </IconButton>
                        )}
                      </span>
                    ),
                  };
                }}
              />
            </div>

            <div style={{ flex: '0 0 50%', borderTop: '1px solid #ddd' }}>
              <NodeSettingsPanel
                selectedNode={settingsNode}
                setSelectedNode={setSettingsNode}
                updateNodeFn={updateNodeFn}
                uiState={uiState as ModelUIState}
                scene={scene}
              />
            </div>
          </div>
        </div>

        {/* Open Button */}
        {!isOpen && (
          <IconButton
            onClick={() => setIsOpen(true)}
            style={{
              position: 'absolute',
              right: 0,
              top: '50%',
              transform: 'translateY(-50%)',
              zIndex: 10,
              background: panelBg,
              borderRadius: '50%',
              boxShadow: '0 0 4px rgba(0,0,0,0.3)',
            }}
            size="small"
          >
            <ChevronLeftIcon />
          </IconButton>
        )}

        {/* Context Menu */}
        <Menu
          open={!!contextMenu}
          onClose={() => setContextMenu(null)}
          anchorReference="anchorPosition"
          anchorPosition={
            contextMenu
              ? { top: contextMenu.mouseY, left: contextMenu.mouseX }
              : undefined
          }
        >

          <MenuItem onClick={() => { onAddLightClick?.(contextMenu?.node); setContextMenu(null); }}>
            Add Light
          </MenuItem>

          {/* Conditionally render Remove Node */}
          {contextMenu && !typesNotModifiable.includes(contextMenu.node.nodeType) && (
            <MenuItem
              onClick={() => {
                setNodeToDelete({ node: contextMenu.node, path: contextMenu.path });
                setContextMenu(null);
              }}
            >
            </MenuItem>
          )}
        </Menu>


        {/* Delete Confirmation Dialog */}
        <Dialog open={!!nodeToDelete} onClose={() => setNodeToDelete(null)}>
          <DialogTitle>Are you sure you want to remove this node?</DialogTitle>
          <DialogActions>
            <Button onClick={() => setNodeToDelete(null)}>Cancel</Button>
            <Button
              color="error"
              onClick={() => {
                if (!nodeToDelete) return;
                const { path, node } = nodeToDelete;

                if (node.nodeType === 'camera') {
                  removeTempHelper(scene);
                  setNodeToDelete(null);
                  if (uiState.viewerState.checkTripodReferences(node.uuid)) {
                    setTripodInfoOpen(true);
                  } else {
                    uiState.viewerState.deleteTripod(node.uuid);
                  }
                  return;
                }

                // Remove current helper.
                removeTempHelper(scene)

                // Remove object3D from scene
                if (node.object3D && node.object3D.parent) {
                  node.object3D.parent.remove(node.object3D);
                  setTransformTargetFunction?.(null);
                }

                const newTree = changeNodeAtPath({
                  treeData,
                  path,
                  getNodeKey: ({ treeIndex }) => treeIndex,
                  newNode: null,
                });

                setTreeData(newTree);
                setNodeToDelete(null);
              }}
            >
              Remove
            </Button>
          </DialogActions>
        </Dialog>
        <InfoDialog
          open={isTripodInfoOpen}
          text="This tripod can't be deleted because it is referenced by a camera dolly."
          onClose={() => setTripodInfoOpen(false)}
        />
        {
          isSaveSceneSettingsDialogOpen && (
            <SaveSceneSettingsDialog
              open={isSaveSceneSettingsDialogOpen}
              onClose={() => setSaveSceneSettingsDialogOpen(false)}
              onSave={(options) => {
                // prompt for file name and save
                const fileName = window.prompt("Enter file name:", "scene_settings.json") || "scene_settings.json";
                const saveJson = uiState.viewerState.saveSceneSettingsToJson(options, scene, controls!.getTarget());
                saveAs(new Blob([JSON.stringify(saveJson, null, 2)], { type: "application/json" }), fileName);  
                setSaveSceneSettingsDialogOpen(false);
                // Handle save options
              }}
              scene={scene}
            />
          )
        }

      </div>
    );
  }
);

export default observer(SceneTreeSortable);
