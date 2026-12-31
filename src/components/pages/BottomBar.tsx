import { Grid, Paper, IconButton, Button, FormControl, Slider, SelectChangeEvent, Input, MenuItem, Select} from '@mui/material';
import { styled } from '@mui/material/styles';
import { useState, useEffect } from 'react';
import useMediaQuery from '@mui/material/useMediaQuery';
import PauseCircleTwoToneIcon from '@mui/icons-material/PauseCircleTwoTone';
import PlayCircleTwoToneIcon from '@mui/icons-material/PlayCircleTwoTone';
import { observer } from 'mobx-react'
import { AnimationClip} from 'three';
import { useTranslation } from 'react-i18next';
import { useModelContext } from '../../state/ModelUIStateContext';
import React, { useCallback, useRef } from 'react';
import CameraPanel from './CameraPanel';
import { OpenSimControlHandle } from '../Components/OpenSimControl';

const NonAnimatedSlider = styled(Slider)(() => ({
  "& .MuiSlider-thumb": {
    transition: 'none'
  },
  "& .MuiSlider-track": {
    transition: 'none'
  },
}));

// Floating overlay container — replaces the old docked <Container>
const OverlayPaper = styled(Paper)(({ theme }) => ({
  position: 'absolute',
  left: '50%',
  bottom: theme.spacing(3),
  transform: 'translateX(-50%)',
  zIndex: 1200, // sits above the R3F canvas, below modals/dialogs
  display: 'inline-flex',
  alignItems: 'center',
  padding: theme.spacing(0.5, 2),
  borderRadius: 999, // pill shape
  maxWidth: 'calc(100vw - 32px)',
  overflowX: 'auto',
  overflowY: 'hidden',
  backgroundColor: "rgba(0, 0, 0, 0.7)",
  backdropFilter: 'blur(10px)',
  WebkitBackdropFilter: 'blur(10px)',
  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.25)',
  pointerEvents: 'auto',
  // hide scrollbar but keep it scrollable on overflow
  scrollbarWidth: 'thin',
  '&::-webkit-scrollbar': {
    height: 4,
  },
}));

interface BottomBarProps {
  ref?: React.RefObject<HTMLButtonElement>;
  animating?: boolean;
  animationList: AnimationClip[];
  animationPlaySpeed?: number;
  animationBounds?: number[];
  controlsRef: OpenSimControlHandle | null; 
}

// Helper function to format seconds to mm:ss.dd
const formatTime = (seconds: number): string => {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const hundredths = Math.floor((seconds % 1) * 100);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${hundredths.toString().padStart(2, '0')}`;
};

// Helper function to parse mm:ss.dd to seconds
// const parseTime = (timeString: string): number => {
//   const [timePart, hundredthsPart] = timeString.split('.');
//   const [mins, secs] = timePart.split(':').map(Number);
//   const hundredths = hundredthsPart ? Number(hundredthsPart) : 0;
//   return (mins * 60) + (secs || 0) + (hundredths / 100);
// };

const BottomBar = React.forwardRef(function CustomContent(
    props: BottomBarProps,
    ref,
  ) {
    const bottomBarRef = useRef(null);
    const { t } = useTranslation();
    const curState = useModelContext();
    const viewerState = curState.viewerState
    const [play, setPlay] = useState(false);
    const [selectedAnim, setSelectedAnim] = useState("None");
    const [dollyIndexInAnimations, setDollyIndexInAnimations] = useState(-1);
    const [currentTimeDisplay, setCurrentTimeDisplay] = useState("00:00.00");
    const [totalDuration, setTotalDuration] = useState(0);
    const [totalDurationDisplay, setTotalDurationDisplay] = useState("00:00.00");
    const isExtraSmallScreen = useMediaQuery((theme:any) => theme.breakpoints.only('xs'));
    const isSmallScreen = useMediaQuery((theme:any) => theme.breakpoints.only('sm'));
    const isMediumScreen = useMediaQuery((theme:any) => theme.breakpoints.only('md'));

    const minWidthSlider = isExtraSmallScreen ? 120 : isSmallScreen ? 150 : isMediumScreen ? 200 : 260;
    const maxWidthTime = 60; // Increased to accommodate mm:ss.dd format
    const dollyAnimations = viewerState.animations.filter((anim, i)=>viewerState.isDollyAnimation[i]);
    const controls = props.controlsRef;

    const handleAnimationChange = useCallback(function handleAnimChangeInternal(animationName: string, animate: boolean) {
      const targetName = animationName
      // remove old dolly animation index if any
      if (dollyIndexInAnimations !== -1) {
        curState.viewerState.removeCurrentAnimationIndex(dollyIndexInAnimations);
        setDollyIndexInAnimations(-1);
      }
      setSelectedAnim(animationName);
      if (targetName === "None") {
        curState.viewerState.setCurrentDollyIndex(-1);
        setDollyIndexInAnimations(-1);
        // 'None' selected: stop animation and reset index
        curState.viewerState.setAnimating(false);
        //curState.viewerState.clearCurrentAnimationIndices();
        setPlay(false);
        return;
      }
      // idx is index into the full animations list rather than dollyAnimations
      const idx = curState.viewerState.animations.findIndex((value: AnimationClip)=>{return (value.name === targetName)});
      curState.viewerState.addCurrentAnimationIndex(idx);
      setDollyIndexInAnimations(idx);
      // Set total duration for new animation
      if (idx !== -1) {
        const animation = curState.viewerState.animations[idx];
        setTotalDuration(animation.duration);
        setTotalDurationDisplay(formatTime(animation.duration));
      }
    }, [curState.viewerState, dollyIndexInAnimations]);

    const handleAnimationChangeEvent = (event: SelectChangeEvent) => {
      const targetName = event.target.value as string
      handleAnimationChange(targetName, play)
    };

    function togglePlayAnimation() {
        if (curState.viewerState.animating) {
          curState.viewerState.setAnimating(false);
          curState.viewerState.setAnimationsNeedUpdate(true)
        }
        else {
          curState.viewerState.setAnimating(true);
          // Start at the selected clip's actual timeline offset.
          const startTime = curState.viewerState.animationStartTimes[dollyIndexInAnimations] ?? 0;
          curState.viewerState.currentAnimationTime=startTime;
          setCurrentTimeDisplay(formatTime(startTime));
          curState.viewerState.animationChange.push({index:dollyIndexInAnimations, 
            operation:"start", startTime: startTime, endTime: totalDuration});
          curState.viewerState.setAnimationsNeedUpdate(true)

        }
        setPlay(!play);
    }

    const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
      if (viewerState.currentAnimationIndices.length === 0) return;

      const timeString = event.target.value;
      setCurrentTimeDisplay(timeString);
    };

    const handleSliderChange = (event: Event, newValue: number | number[]) => {
      if (viewerState.currentAnimationIndices.length === 0) return;
      if (dollyIndexInAnimations === -1) return;
      if (controls !==null) {
        controls.setEnabled(false);
      }
      const percentage = newValue as number;
      const currentAnimation = viewerState.animations[dollyIndexInAnimations];
      if (currentAnimation) {
        const newTime = (percentage / 100) * currentAnimation.duration;
        viewerState.currentAnimationTime = newTime;
        curState.currentFrame = Math.trunc((newTime / currentAnimation.duration) * 100);
        if (curState.isGuiMode) {
          curState.setTimeGUIAnimation(newTime);   // move the GUI motion slider
        }
        // Force the animation to update immediately when manually scrubbing
        if (!viewerState.animating) {
          // This will trigger the scene to update the animation pose
          curState.viewerState.animationChange.push({index:-1, operation:"timeChange", time: newTime});
          curState.viewerState.animationsNeedUpdate = true;
        }
        else {
          // If the animation is playing, we want to pause it when scrubbing
          curState.viewerState.setAnimating(false);
          setPlay(false);
        }
      }
    };

    // Calculate current percentage for slider
    const getCurrentPercentage = (): number => {
      if (viewerState.currentAnimationIndices.length === 0 || totalDuration === 0) return 0;
      const startTime = curState.viewerState.animationStartTimes[dollyIndexInAnimations] ?? 0;
      return ((viewerState.currentAnimationTime - startTime) / totalDuration) * 100;
    };

    // Format value for slider tooltip
    const valueLabelFormat = (value: number): string => {
      if (viewerState.currentAnimationIndices.length === 0 || totalDuration === 0) return "00:00.00";
      const time = (value / 100) * totalDuration;
      return formatTime(time);
    };

    useEffect(() => {
      if (viewerState.currentDollyIndex !== -1){
        // compute index and selectedAnim from current Dollyconst 
        const dollyName = curState.viewerState.cameraDollies[viewerState.currentDollyIndex].name;
        const idx = curState.viewerState.animations.findIndex((value: AnimationClip)=>{return (value.name === dollyName)});
        if (idx !== dollyIndexInAnimations) {
          setDollyIndexInAnimations(idx); 
          //console.log(`Dolly index in animations updated to ${idx} for dolly ${dollyName}`);
          curState.viewerState.addCurrentAnimationIndex(idx);
        }
        if (curState.viewerState.animations.length > 0 && idx >= 0)
        { // Make sure name exists in select as may have been deleted or renamed
          setSelectedAnim(curState.viewerState.animations[idx].name)
          handleAnimationChange(curState.viewerState.animations[idx].name, false)
        }
        else if (curState.viewerState.currentAnimationIndices.length === 0){
          handleAnimationChange("None", false);
        }
      }
      
      if (play && !curState.viewerState.animating) {
        setPlay(false);
      }
    }, [curState.viewerState.animations, curState.viewerState.currentAnimationIndices, 
      curState.viewerState.cameraDollies, curState.viewerState.currentDollyIndex, 
      curState.viewerState.animationsNeedUpdate, dollyIndexInAnimations, 
      viewerState.currentDollyIndex, curState.viewerState, curState.viewerState.animating,
      play]);

    return (
      <OverlayPaper ref={(ref as any) || bottomBarRef} elevation={0}>
        <Grid container spacing={1} alignItems="center" wrap="nowrap">
            <>
              <Grid item sx={{ display: { lg: 'block' } }}>
                  <CameraPanel uState={curState} controlsRef={props.controlsRef} />
              </Grid>
            </>
          { dollyAnimations.length < 1 ? null : (
          <Grid item>
            <FormControl margin="dense" size="small" variant="standard" sx={{maxWidth: 100 }}>
              <Select
                labelId="simple-select-standard-label"
                label={t('visualizationControl.animate')}
                value={selectedAnim}
                onChange={handleAnimationChangeEvent}
                displayEmpty
                disabled={dollyAnimations.length < 1}>
                  <MenuItem value="None">None</MenuItem>
                  {dollyAnimations.map(anim=> (
                    <MenuItem key={anim.name} value={anim.name}>
                      {anim.name}
                    </MenuItem>
                  ))}
              </Select>
            </FormControl>
          </Grid>
          )}
          {!curState.isGuiMode && (
            <Grid item>
              <FormControl margin="dense" size="small" variant="standard">
                <IconButton
                  size="small"
                  color="primary"
                  value={'Animation'}
                  disabled={dollyIndexInAnimations === -1}
                  onClick={togglePlayAnimation}>
                    {play?<PauseCircleTwoToneIcon/>:<PlayCircleTwoToneIcon/>}
                </IconButton>
              </FormControl>
            </Grid>
          )}
          <Grid item>
            <FormControl margin="dense" size="small" sx={{minWidth: minWidthSlider}}>
              <NonAnimatedSlider
                value={getCurrentPercentage()}
                aria-label="Animation timeline"
                valueLabelDisplay="auto"
                valueLabelFormat={valueLabelFormat}
                onChange={handleSliderChange}
                onChangeCommitted={() => {
                  if (controls !==null) {
                    controls.setEnabled(true);
                  }
                }}
                disabled={dollyIndexInAnimations === -1}/>
            </FormControl>
          </Grid>
          {/// Time display in mm:ss.dd format with total duration
          }
          <Grid item>
            <FormControl margin="dense" size="small" variant="filled">
              <Input
                sx={{maxWidth: maxWidthTime}}
                size="small"
                value={currentTimeDisplay}
                onChange={handleInputChange}
                inputProps={{
                  pattern: '^\\d{1,2}:\\d{2}\\.\\d{2}$',
                  placeholder: 'mm:ss.dd',
                  'aria-labelledby': 'time-input'}}
                disabled={dollyIndexInAnimations === -1}/>
            </FormControl>
          </Grid>
          {/// Total duration display
          dollyAnimations.length > 0 && dollyIndexInAnimations >= 0 && (
            <Grid item>
              <span style={{
                fontSize: '0.875rem',
                color: 'text.secondary',
                marginLeft: '4px',
                whiteSpace: 'nowrap'
              }}>
                / {totalDurationDisplay}
              </span>
            </Grid>
          )}
        </Grid>
        <Grid item>
        <FormControl margin="dense" size="small" variant="standard">
          <Button
          className="cancel-button"
          variant="contained"
          onClick={()=>curState.setIsInDollyEditMode(false)}
        >
          Close
        </Button>
        </FormControl>
        </Grid>
      </OverlayPaper>
    )
});

export default observer(BottomBar)
