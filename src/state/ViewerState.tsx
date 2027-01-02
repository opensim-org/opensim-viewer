import { makeObservable, observable, action, runInAction } from 'mobx'
import { Color, Vector3, Camera, AnimationClip, 
    VectorKeyframeTrack, QuaternionKeyframeTrack, PerspectiveCamera, Group, Object3D } from 'three'

export class CameraFrame {
    cam_uuid: string
    time: number
    constructor(camera_uuid: string, time: number) {
        this.cam_uuid = camera_uuid
        this.time = time
    }
}

interface CamData {
    object: {
        uuid: string
        name: string
        position: Vector3
        rotation: Vector3
        scale: Vector3
    }
}
export class CameraDolly {
    name: string
    desc: string | null
    cameraFrames: CameraFrame[]
    constructor(name:string| "", desc:string|null=null){
        this.name = name
        this.desc = desc
        this.cameraFrames = []
    }
    toJSON() {
    return {
      name: this.name,
      // You can transform, rename, or omit fields here
      desc: this.desc,
      cameraFrames: this.cameraFrames.map(frame => ({
        cam_uuid: frame.cam_uuid,
        time: frame.time
      })),
    }
  }

}

export class ViewerState {
    currentModelPath: string
    featuredModelsFilePath: string
    dark: boolean
    isLocalUpload: boolean
    isLoggedIn: boolean
    isFullScreen: boolean
    snapshotName: string
    snapshotFormat: string
    recordedVideoName: string
    recordedVideoFormat: string
    recordedVideoFPS: number
    recordedVideoAspectRatio: string
    showAspectRatioGuides: boolean
    isRecordingVideo: boolean
    isProcessingVideo: boolean
    videoRecorderBaseDimension: number
    videoRecorderPreserveAspectRatio: boolean

    isTrimmingMotion = false
    videoRecorderNumLoops: number
    videoRecorderStartTime: number
    videoRecorderEndTime: number

    // External time control for recording
    isTimeControlledExternally: boolean
    externalAnimationTime: number

    user_uuid: string
    // user preferences
    userPreferencesJsonPath: string = ''
    userPreferences: any = null
    // scene options
    backgroundColor: Color
    backgroundImage: string | null
    useTexture: boolean
    sceneLightPosition: Vector3
    // sky options
    skyTextureIndex: number
    defaultSkyTextures: string[]
    skyVisible: boolean
    // floor options
    textureIndex: number
    defaultFloorTextures: string[]
    floorRound: boolean
    floorVisible: boolean
    floorHeight: number
    // light
    lightIntensity: number
    lightColor: Color
    spotLight: boolean
    // toolbar options
    rotating: boolean
    pending_key: string
    // update control
    sceneVersion: number
    // cameras
    defaultCamera: Camera | null
    cameras: Camera[]
    targets: Vector3[]
    currentCameraIndex: number
    // targets
    lookAtTarget: string
    saveCameraAndTarget: boolean // used to request control save current camera and target to this state
    saveCameraName: string | undefined
    // camera Animations, sequences, then animations created by interpolating sequences
    cameraDollies: CameraDolly[]
    currentDollyIndex: number
    // Animation support
    animating: boolean
    animationSpeed: number
    animations: AnimationClip[]
    isDollyAnimation: boolean[] = []
    animationStartTimes: number[] // parallel array to animations to track start time for each clip, needed for proper synchronization when multiple clips are playing
    animationRoots: Object3D[] // roots for each animation clip
    currentAnimationIndices: number[]
    animationsNeedUpdate: boolean
    animationChange: Object[]
    camerasNeedUpdate: boolean
    currentAnimationTime: number
    forceAnimationUpdate: boolean;

    // Tripods place holder
    tripodsGroup: Group | null
    constructor(
        currentModelPathState: string,
        featuredModelsFilePathState: string,
        darkState: boolean,
        isLocalUploadState: boolean,
        isLoggedInState: boolean,
        isFullScreenState: boolean,
        snapshotName: string,
        snapshotFormat: string,
        recordedVideoName: string,
        recordedVideoFormat: string,
        isRecordingVideo: boolean,
        isProcessingVideo: boolean
    ) {
        this.userPreferences = observable({
            skyTexturePath: '',
            floorTexturePath: ''
        });
        this.currentModelPath = currentModelPathState
        this.featuredModelsFilePath = featuredModelsFilePathState
        this.dark = darkState
        this.isLocalUpload = isLocalUploadState
        this.isLoggedIn = isLoggedInState
        this.isFullScreen = isFullScreenState
        this.snapshotName = snapshotName
        this.snapshotFormat = snapshotFormat
        this.recordedVideoName = recordedVideoName
        this.recordedVideoFormat = recordedVideoFormat
        this.isRecordingVideo = isRecordingVideo
        this.isProcessingVideo = isProcessingVideo
        // Default values here is not used as selected in interface before start recording.
        this.recordedVideoFPS = 30
        this.recordedVideoAspectRatio = "16:9"
        this.showAspectRatioGuides = false
        this.videoRecorderBaseDimension = 1920

        this.isTrimmingMotion = false
        this.videoRecorderNumLoops = 1
        this.videoRecorderStartTime = 0.0
        this.videoRecorderEndTime = 1.0

        this.videoRecorderPreserveAspectRatio = true

        // Initialize external time control properties
        this.isTimeControlledExternally = false
        this.externalAnimationTime = 0

        this.user_uuid = ''
        this.backgroundColor = new Color(0.12, 0.12, 0.12)
        this.backgroundImage = null
        this.useTexture = false
        this.skyTextureIndex = 0
        this.defaultSkyTextures = [
            '/assets/skyTextures/death-valley-alberto.jpg',
            '/assets/skyTextures/San_Carlo_(Grantola)_-_photosphere_of_interior.jpg',
            '/assets/skyTextures/Photosphere_in_Pozzolo_(Domaso)_2.jpg',
            '/assets/skyTextures/Photosphere_VML4_between_Nessa_and_L\'Agnone_01.jpg',
        ]
        this.skyVisible = true
        this.textureIndex = 0
        this.defaultFloorTextures = [
            '/assets/floorTextures/tile.jpg',
            '/assets/floorTextures/wood-floor.jpg',
            '/assets/floorTextures/Cobblestone.png',
            '/assets/floorTextures/cement.jpg',
            '/assets/floorTextures/grassy_d.png'
        ]
        this.floorVisible = true
        this.floorRound = false
        this.floorHeight = 0
        this.sceneLightPosition = new Vector3(0.1, 1.5, -0.5)
        this.lightIntensity = 0.25
        this.lightColor = new Color(1.0, .9, 0.78)
        this.spotLight = false
        this.rotating = false;
        this.pending_key = ""
        this.sceneVersion = 0
        this.defaultCamera = null
        this.cameras = []
        this.targets = []
        this.currentCameraIndex = -1
        this.lookAtTarget = ""
        this.saveCameraAndTarget = false;
        this.saveCameraName = undefined;
        this.cameraDollies = []
        this.currentDollyIndex = -1
        this.animating = false
        this.animationSpeed = 1.0
        this.animations = []
        this.animationRoots = []
        this.animationStartTimes = []
        this.currentAnimationIndices = []; // support multiple selection
        this.animationsNeedUpdate = false
        this.animationChange = []
        this.currentAnimationTime = 0
        this.camerasNeedUpdate = false
        this.forceAnimationUpdate = false
        this.tripodsGroup = null
        makeObservable(this, {
            currentModelPath: observable,
            featuredModelsFilePath: observable,
            dark: observable,
            isLocalUpload: observable,
            isLoggedIn: observable,
            isFullScreen: observable,
            setCurrentModelPath: action,
            setFeaturedModelsFilePath: action,
            setSnapshotName: action,
            setSnapshotFormat: action,
            setRecordedVideoName: action,
            setRecordedVideoFormat: action,
            setRecorderFPS: action,
            setRecorderAspectRatio: action,
            setIsLoggedIn: action,
            setFloorHeight: action,
            setFloorRound: action,
            snapshotName: observable,
            snapshotFormat: observable,
            recordedVideoName: observable,
            recordedVideoFormat: observable,
            recordedVideoFPS: observable,
            recordedVideoAspectRatio: observable,
            isRecordingVideo: observable,
            videoRecorderBaseDimension: observable,
            showAspectRatioGuides: observable,
            setShowAspectRatioGuides: action,
            setVideoRecorderBaseDimension: action,
            isTrimmingMotion: observable,
            videoRecorderNumLoops: observable,
            videoRecorderStartTime: observable,
            videoRecorderEndTime: observable,
            videoRecorderPreserveAspectRatio: observable,
            isTimeControlledExternally: observable,
            externalAnimationTime: observable,
            setIsTimeControlledExternally: action,
            setExternalAnimationTime: action,
            userPreferencesJsonPath: observable,
            userPreferences: observable,
            setUserPreferencesJsonPath: action,
            loadUserPreferences: action,
            isProcessingVideo: observable,
            setIsProcessingVideo: action,
            setIsRecordingVideo: action,
            setIsTrimmingMotion: action,
            setVideoRecorderNumLoops: action,
            setVideoRecorderStartTime: action,
            setVideoRecorderEndTime: action,
            defaultFloorTextures: observable,
            skyVisible: observable,
            skyTextureIndex: observable,
            setSkyTextureIndex: action,
            floorHeight: observable,
            floorRound: observable,
            floorVisible: observable,
            textureIndex: observable,
            setFloorTextureIndex: action,
            backgroundColor: observable,
            setBackgroundColor: action,
            useTexture: observable,
            setUseTexture: action,
            lightIntensity: observable,
            lightColor: observable,
            spotLight: observable,
            setIsLocalUpload: action,
            rotating: observable,
            setRotating: action,
            cameras: observable,
            setCamerasList: action,
            deleteTripod: action,
            cameraDollies: observable,
            currentDollyIndex: observable,
            setCurrentDollyIndex: action,
            animationSpeed: observable,
            animations: observable,
            setAnimationList: action,
            setAnimationListWithRoots: action,
            animationRoots: observable,
            setAnimationSpeed: action,
            currentCameraIndex: observable,
            setCurrentCameraIndex: action,
            sceneVersion: observable,
            setSceneVersion: action,
            animationsNeedUpdate: observable,
            camerasNeedUpdate: observable,
            setAnimationsNeedUpdate: action,
            setCamerasNeedUpdate: action,
            currentAnimationTime: observable,
            setCurrentAnimationTime: action,
            forceAnimationUpdate: observable,
            setForceAnimationUpdate: action
        })
    }

    setCurrentModelPath(newState: string) {
        this.currentModelPath = newState
    }
    setFeaturedModelsFilePath(newState: string) {
        this.featuredModelsFilePath = newState
    }
    setDark(newState: boolean) {
        this.dark = newState
    }
    setIsLocalUpload(newState: boolean) {
      this.isLocalUpload = newState
    }
    setIsLoggedIn(newState: boolean) {
        this.isLoggedIn = newState
        if (this.isLoggedIn){
            // Cache user_uuid until logout
            const userName = localStorage.getItem('CognitoIdentityServiceProvider.6jlm2jeibh9aqb0dg34q2uf8pu.LastAuthUser');
            const storedDataString = localStorage.getItem('CognitoIdentityServiceProvider.6jlm2jeibh9aqb0dg34q2uf8pu.'+userName+'.userData');
              if (storedDataString != null) {
                let storedData = JSON.parse(storedDataString);
                storedData["UserAttributes"].forEach((element:any) => {
                  if (element["Name"] === "sub") {
                    this.user_uuid = element["Value"];
                  }
                });
              }
        }
    }
    setIsFullScreen(newState: boolean) {
      this.isFullScreen = newState
    }
    setSnapshotName(newState: string) {
        this.snapshotName = newState
    }
    setSnapshotFormat(newState: string) {
        this.snapshotFormat = newState
    }
    setRecordedVideoName(newState: string) {
        this.recordedVideoName = newState
    }
    setRecordedVideoFormat(newState: string) {
        this.recordedVideoFormat = newState
    }
    setRecorderFPS(newFPS: number) {
        this.recordedVideoFPS = newFPS
    }
    setRecorderAspectRatio(newAspectRatio: string) {
        this.recordedVideoAspectRatio = newAspectRatio
    }
    setVideoRecorderBaseDimension(dimension: number) {
      this.videoRecorderBaseDimension = dimension
    }
    setShowAspectRatioGuides(newValue: boolean){
      this.showAspectRatioGuides = newValue
    }
    setVideoRecorderPreserveAspectRatio(newAspectRatio: boolean) {
      this.videoRecorderPreserveAspectRatio = newAspectRatio
    }
    setIsProcessingVideo(newState: boolean) {
        this.isProcessingVideo = newState
    }
    setIsRecordingVideo(newState: boolean) {
        this.isRecordingVideo = newState
    }
    setIsTrimmingMotion(newState: boolean) {
        this.isTrimmingMotion = newState
    }
    setVideoRecorderNumLoops(newValue: number) {
        this.videoRecorderNumLoops = newValue
    }
    setVideoRecorderStartTime(newValue: number) {
        this.videoRecorderStartTime = newValue
    }
    setVideoRecorderEndTime(newValue: number) {
        this.videoRecorderEndTime = newValue
    }
    setIsTimeControlledExternally(newState: boolean) {
        this.isTimeControlledExternally = newState
    }
    setExternalAnimationTime(newTime: number) {
        this.externalAnimationTime = newTime
    }
    setLightColor(newColor: Color) {
        this.lightColor = newColor
    }
    setBackgroundColor(newColor: Color) {
        this.backgroundColor = newColor
    }
    setUseTexture(useTexture: boolean) {
        this.useTexture = useTexture
    }
    setFloorTextureIndex(newIndex: number) {
        this.textureIndex = newIndex
    }
    setFloorHeight(newHeight: number) {
        this.floorHeight = newHeight
    }
    setFloorRound(isRound: boolean) {
      this.floorRound = isRound
    }
    setLightIntensity(newLight: number) {
        this.lightIntensity = newLight
    }
    setSkyTextureIndex(newIndex: number) {
        this.skyTextureIndex = newIndex
        if (newIndex === -1)
            this.skyVisible = false
        else
            this.skyVisible = true
    }
    setRotating(newState: boolean) {
        this.rotating = newState
    }
    handleKey(key: string) {
        this.pending_key = key
    }
    setUserPreferencesJsonPath(path: string) {
      this.userPreferencesJsonPath = path
    }
    setDefaultCamera(cam: Camera) {
        this.defaultCamera = cam
    }
    setCamerasList(cameras: Camera[]) {
        this.cameras=cameras
    }
    setCurrentCameraIndex(newIndex: number) {
        this.currentCameraIndex = newIndex
    }
    setCurrentDollyIndex(newIndex: number) {
        this.currentDollyIndex = newIndex
    }
    setLookAtTarget(target_uuid: string) {
      this.lookAtTarget = target_uuid
    }
    addCameraDolly(newSequence:CameraDolly){
        this.cameraDollies.push(newSequence);
        const theClip = this.createAnimationClipFromSequence(newSequence);
        this.animations.push(theClip);
        this.isDollyAnimation.push(true)
        this.animationStartTimes.push(this.getClipStartTime(theClip)); // Compute from clip
        this.animationRoots.push(this.defaultCamera!); // Should be default camera
        this.setCurrentDollyIndex(this.cameraDollies.length - 1);
        const dollyAnimationIndex = this.animations.length - 1;
        this.animationChange.push({index:dollyAnimationIndex, operation:"add"});
        // remove from currentAnimationIndices any dolly animations
        this.currentAnimationIndices = this.currentAnimationIndices.filter(index => !this.isDollyAnimation[index]);
        // if we are adding a new dolly animation, we want to make sure it is included in the current animation indices
        this.addCurrentAnimationIndex(dollyAnimationIndex);
        this.setAnimationsNeedUpdate(true);

    }
    updateCameraDolly(newSequence:CameraDolly){
        // update entry at  this.currentDollyIndex
        //keep track of old name as it may have changed and we need to update the animation clip name as well
        const oldName = this.cameraDollies[this.currentDollyIndex].name;
        this.cameraDollies.splice(this.currentDollyIndex, 1, newSequence);
        const theClip = this.createAnimationClipFromSequence(newSequence);
        // find old dolly in animations by name and replace with new clip
        const oldClipIndex = this.animations.findIndex(clip => clip.name === oldName);
        this.animations.splice(oldClipIndex, 1, theClip);
        this.animationStartTimes.splice(oldClipIndex, 1, this.getClipStartTime(theClip)); // reset start time for updated clip
        this.animationChange.push({index:oldClipIndex, operation:"update"});
        this.setAnimationsNeedUpdate(true);
    }
    setAnimationList(animations: AnimationClip[]) {
        this.animations=animations
    }
    setAnimationListWithRoots(animations: AnimationClip[], roots: Object3D[]) {
        this.setAnimationList(animations);
        this.animationRoots=roots;
        this.setAnimationsNeedUpdate(true);
    }
    setAnimationSpeed(newSpeed: number) {
        this.animationSpeed = newSpeed
    }
    setAnimating(newState: boolean){
        this.animating = newState
    }

    addCurrentAnimationIndex(newIndex: number) {
        if (!this.currentAnimationIndices.includes(newIndex)) {
            this.currentAnimationIndices.push(newIndex);
        }
    }
    removeCurrentAnimationIndex(removeIndex: number) {
        this.currentAnimationIndices = this.currentAnimationIndices.filter(index => index !== removeIndex);
    }
    removeAnimationsForModelUUID(modelUUID: string) {
        // Implement logic to remove animations related to the given model UUID
        // This is a placeholder for the actual implementation
        const indicesToRemove: number[] = [];
        this.animationRoots.forEach((anim, index) => {
            if (anim.uuid === modelUUID) {
                indicesToRemove.push(index);
            }
        });
        for (let i = indicesToRemove.length - 1; i >= 0; i--) {
            const idx = indicesToRemove[i];
            this.animations.splice(idx, 1);
            this.isDollyAnimation.splice(idx, 1);
            this.animationStartTimes.splice(idx, 1);
            this.animationRoots.splice(idx, 1);
            this.removeCurrentAnimationIndex(idx);
        }
    }
    clearCurrentAnimationIndices() {
        this.currentAnimationIndices = [];
    }
    createAnimationClipFromSequence(newSequence: CameraDolly): AnimationClip {
        const numFrames = newSequence.cameraFrames.length
        const duration = newSequence.cameraFrames[numFrames-1].time
        const positions: number[] = []
        const orientations: number[] = []
        const keyFrameTimes: number[] = []
        for (let i=0; i< newSequence.cameraFrames.length; i++){
            const frame = newSequence.cameraFrames[i]
            const cam = this.cameras.find(cam => cam.uuid === frame.cam_uuid) as Camera;
            cam.position.toArray(positions, 3*i)
            cam.quaternion.toArray(orientations, 4*i)
            keyFrameTimes.push(frame.time)
        }
        // Create 2 keyframetracks one for camera, 2nd for target
        const positionKF = new VectorKeyframeTrack( '.position', keyFrameTimes, positions );
        const orientationKF = new QuaternionKeyframeTrack( '.quaternion', keyFrameTimes, orientations );

        // Create an AnimationClip from saved KeyFrameCameras, add to ui
        return new AnimationClip(newSequence.name!, duration, [positionKF, orientationKF])
    }
    getClipStartTime(clip: THREE.AnimationClip): number {
        let start = Infinity;
        for (const track of clip.tracks) {
            if (track.times.length > 0) {
            start = Math.min(start, track.times[0]); // times[] is sorted ascending
            }
        }
        return start === Infinity ? 0 : start;
    }
    async loadUserPreferences() {
        try {
            const response = await fetch(this.userPreferencesJsonPath);
            if (!response.ok) throw new Error(`Failed to load preferences from ${this.userPreferencesJsonPath}`);
            const data = await response.json();

            runInAction(() => {
                // Update the observable properties
                if (data['sky-texture-path']) {
                    this.userPreferences.skyTexturePath = data['sky-texture-path'];
                }
                if (data['floor-texture-path']) {
                    this.userPreferences.floorTexturePath = data['floor-texture-path'];
                }
            });
        } catch (error) {
            console.error("Error loading user preferences:", error);
        }
    }
    addCamera(camera: PerspectiveCamera, target: Vector3,
                suggestedName: string | undefined,
                setCurrent: boolean | undefined = false,
                preserveUuid: boolean = false) {
        const camClone = camera.clone()
        if (suggestedName === undefined){
            if (this.saveCameraName !== undefined && this.saveCameraName !== "" )
                camClone.name = this.saveCameraName;
            else
                camClone.name = "Tripod_"+this.cameras.length
        }
        else
            camClone.name = suggestedName;
        const uniqueName = this.getUniqueCameraName(camClone.name);
        camClone.name = uniqueName;
        if (preserveUuid === true && camera.uuid)
            camClone.uuid = camera.uuid;
        this.cameras.push(camClone);
        this.targets.push(target.clone())
        this.tripodsGroup!.add(camClone);
        if (setCurrent!== false)
            this.currentCameraIndex = (this.cameras.length - 1);
        this.setSceneVersion(this.sceneVersion +1);
        return camClone;
    }
    getUniqueCameraName(name: string) {
        const cameraNames = new Set<string>();

        this.cameras.forEach(cam => {
            cameraNames.add(cam.name);
        });

        let uniqueName = name;
        let counter = 1;
        while (cameraNames.has(uniqueName)) {
            uniqueName = `${name}_${counter}`;
            counter++;
        }
        return uniqueName;
    }

    addTripodAndTime(name: string) {
        this.addCamera(this.defaultCamera as PerspectiveCamera, new Vector3(0, 0, 0), name);
        return { tripodName: name, tripodTime: this.currentAnimationTime };
    }

    deleteCurrentCamera() {
        const idx = this.currentCameraIndex;
        const cam = this.cameras[idx];
        // Remove from scene
        if (cam !== undefined) {
            cam.removeFromParent();
            // remove from cached arrays
            this.cameras.splice(idx, 1);
            this.targets.splice(idx,1);
            // Fix current if needed
            if (idx > this.cameras.length-1)
                this.setCurrentCameraIndex(this.cameras.length-1)
        }
        this.setSceneVersion(this.sceneVersion +1);
    }
    checkTripodReferences(cameraUuid: string) {
        return this.cameraDollies.some(dolly =>
            dolly.cameraFrames.some(frame => frame.cam_uuid === cameraUuid)
        );
    }
    deleteTripod(cameraUuid: string) {
        const idx = this.cameras.findIndex(camera => camera.uuid === cameraUuid);
        if (idx === -1) return;

        this.cameras[idx].removeFromParent();
        this.cameras.splice(idx, 1);
        this.targets.splice(idx, 1);

        if (this.cameras.length === 0) {
            this.setCurrentCameraIndex(-1);
        } else if (idx < this.currentCameraIndex) {
            this.setCurrentCameraIndex(this.currentCameraIndex - 1);
        } else if (idx === this.currentCameraIndex) {
            this.setCurrentCameraIndex(Math.min(idx, this.cameras.length - 1));
        }

        this.setSceneVersion(this.sceneVersion + 1);
    }
    deleteCurrentDolly() {
        const idx = this.currentDollyIndex;
        const dolly = this.cameraDollies[idx];
        if (dolly !== undefined) {
            // remove from cached arrays
            this.cameraDollies.splice(idx, 1);
           // Fix current if needed
            if (idx > this.cameraDollies.length-1)
                this.setCurrentDollyIndex(this.cameraDollies.length-1)
        }
        this.animations.splice(idx, 1);
        this.animationRoots.splice(idx, 1);
        this.removeCurrentAnimationIndex(idx);
        this.animationChange.push({index:idx, operation:"delete"});
        this.setAnimationsNeedUpdate(true);
    }
    addDollyAndCameras(newSequenceJson:CameraDolly, camerasJson: any[], targetsJson: any[]) {
        // Add any cameras not already in list
        let mapUuidToCam = new Map<string, Camera>();
        camerasJson.forEach((camData:CamData, index: number) => {
            const data = camData;
            const existing = this.cameras.find(c => c.uuid === data.object.uuid);
            if (!existing) {
                let camera = new PerspectiveCamera();
                camera.name = data.object.name
                camera.position.copy(data.object.position)
                camera.rotation.fromArray(data.object.rotation.toArray())
                camera.scale.copy(data.object.scale)
                this.addCamera(camera, new Vector3(targetsJson[index]), camera.name, false);
                mapUuidToCam.set(data.object.uuid, camera);
            }
        });
        // Add the dolly
        const newDolly = new CameraDolly(newSequenceJson.name, newSequenceJson.desc);
        for (let i=0; i<newSequenceJson.cameraFrames.length; i++){
            const frameJson = newSequenceJson.cameraFrames[i];
            const camName = mapUuidToCam.get(frameJson.cam_uuid)!.name
            const cam = this.cameras.find(c => c.name === camName);
            if (cam) {
                const newFrame = new CameraFrame(cam.uuid, frameJson.time);
                newDolly.cameraFrames.push(newFrame);
            }
        }
        this.addCameraDolly(newDolly);
    }
    saveCamerasToJson() {
        const camerasJson = this.cameras.map(cam => ({
            object: {
                uuid: cam.uuid,
                name: cam.name,
                position: cam.position.toArray(),
                rotation: cam.rotation.toArray(),
                scale: cam.scale.toArray()
            }
        }));
        const targetsJson = this.targets.map(tgt => tgt.toArray());
        // Save camerasJson to a file or database
        const jsonSave = {
            cameras: camerasJson,
            targets: targetsJson
        }
        return jsonSave;
    }
    saveDolliesToJson() {
        const camsJson = this.saveCamerasToJson();
        const dolliesJson = this.cameraDollies.map(camDolly => ({
            object: {
                desc: camDolly.desc,
                name: camDolly.name,
                cameraFrames: camDolly.cameraFrames.map(frame => ({
                    cam_uuid: frame.cam_uuid,
                    time: frame.time
                }))
            }
        }));
        // Save camerasJson to json object, let client save to file or database
        const jsonSave = {
            cameras: camsJson.cameras,
            targets: camsJson.targets,
            dollies: dolliesJson
        }
        return jsonSave;
    }
    loadDolliesFromJson(json: any) {
        // Load dolliesJson from a file or database
        const readDollies: CameraDolly[] = [];
        const dolliesJson: any[] = json.dollies;

        this.loadCamerasFromJson(json);
        dolliesJson.forEach(dollyData => {
            const newDolly = new CameraDolly(dollyData.object.name, dollyData.object.desc);
            dollyData.object.cameraFrames.forEach((frameData: CameraFrame) => {
                const newFrame = new CameraFrame(frameData.cam_uuid, frameData.time);
                newDolly.cameraFrames.push(newFrame);
            });
            readDollies.push(newDolly);
        });
        // for every read dolly add to state
        readDollies.forEach(dolly => {
            this.addCameraDolly(dolly);
        });
    }
    loadCamerasFromJson(json: any) {
        // Load camerasJson from a file or database
        const readCameras: PerspectiveCamera[] = []
        const camerasJson: any[] = json.cameras;
        camerasJson.forEach(camData => {
            const camera = new PerspectiveCamera();
            camera.name = camData.object.name;
            camera.uuid = camData.object.uuid;
            camera.position.fromArray(camData.object.position);
            camera.rotation.fromArray(camData.object.rotation);
            camera.scale.fromArray(camData.object.scale);
            readCameras.push(camera);
        });
        const readTargets: Vector3[] = [];
        const targetsJson: any[] = json.targets;
        targetsJson.forEach(tgtData => {
            const target = new Vector3().fromArray(tgtData);
            readTargets.push(target);
        });
        // for every read camera and associated target add to state
        readCameras.forEach((cam, index) => {
            const tgt = readTargets[index] || new Vector3(0,0,0);
            this.addCamera(cam, tgt, cam.name, false, true);
        });
    }
    setTripodsGroup(grp: Group) {
        this.tripodsGroup = grp;
    }
    setSceneVersion(version: number) {
        this.sceneVersion = version;
    }
    setAnimationsNeedUpdate(needsUpdate: boolean) {
        this.animationsNeedUpdate = needsUpdate;
    }
    setCurrentAnimationTime(time: number) {
        this.currentAnimationTime = time;
    }
    setForceAnimationUpdate(value: boolean) {
      this.forceAnimationUpdate = value;
    }
    setCamerasNeedUpdate(value: boolean) {
      this.camerasNeedUpdate = value;
      this.setSceneVersion(this.sceneVersion + 1); // Increment scene version when cameras need update
    }
    object3DAttributeChange(sceneObject: Object3D) {
        // Force a MobX-visible update when Three.js objects mutate in-place (e.g., camera renames).
        if (sceneObject.type === "PerspectiveCamera" || sceneObject.type === "OrthographicCamera") {
            this.setCamerasNeedUpdate(true);
        }
    }
    getModelOffsetsJson(scene:THREE.Scene) {
        var offsets: any = {
            "type": "transforms",
             "positions": []
        };
        // find the scene node for modelsGroup and get the offsets for each model group in its parent
        scene.traverse((child) => {
            if (child.name.startsWith("Models")) {
                const modelsGroup = child;
                for (let i = 0; i < modelsGroup.children.length; i++) {
                    const model = modelsGroup.children[i];
                    offsets.positions.push({
                        uuid: model.uuid,
                        position: model.position.toArray()
                    });
                }
            }
        });
        return JSON.stringify(offsets);
    }
    applyModelOffsetsFromJson(scene:THREE.Scene, offsetsJson: string) {
        const offsets = JSON.parse(offsetsJson);
        scene.traverse((child) => {
            if (child.name.startsWith("Models")) {
                const modelsGroup = child;
                // If the number of offsets is less than the number of models, only apply to the available ones
                for (let i = 0; i < modelsGroup.children.length && i < offsets.positions.length; i++) {
                    const model = modelsGroup.children[i];
                    const offset = offsets.positions[i];
                    if (offset) {
                        model.position.fromArray(offset.position);
                    }
                }
            }
        });
    }
    saveSceneSettingsToJson(options: any, scene:THREE.Scene | null, cameraTarget: Vector3 | null) {
        const jsonSave = {
            default_camera:  this.defaultCamera!.toJSON(),
            camera_target: cameraTarget?.toArray(),
            dolly_list: this.saveDolliesToJson(),
            offsets: this.getModelOffsetsJson(scene!),
            options: options
        }
        return jsonSave;
    }
}

export default ViewerState
