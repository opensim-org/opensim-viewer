import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';

interface InfoDialogProps {
  open: boolean;
  text: string;
  onClose: () => void;
}

export default function InfoDialog({ open, text, onClose }: InfoDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Info</DialogTitle>
      <DialogContent sx={{ whiteSpace: 'pre-wrap', fontSize: 'sm' }}>{text}</DialogContent>
      <DialogActions>
        <Button onClick={onClose} variant="contained">OK</Button>
      </DialogActions>
    </Dialog>
  );
}
