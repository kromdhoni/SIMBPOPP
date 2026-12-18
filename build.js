const { exec } = require('child_process');
exec('npm run build', { cwd: 'D:\\M A S T E R\\. AI\\SIMBPOPP YPM' }, (error, stdout, stderr) => {
  if (error) {
    console.error('Build error:', error.message);
    return;
  }
  if (stderr) {
    console.error('Build stderr:', stderr);
    return;
  }
  console.log('Build stdout:', stdout);
  
  // Check if dist folder was created
  const fs = require('fs');
  const distPath = 'D:\\M A S T E R\\. AI\\SIMBPOPP YPM\\dist';
  if (fs.existsSync(distPath)) {
    console.log('SUCCESS: dist folder created');
    const files = fs.readdirSync(distPath);
    console.log('Files in dist:', files);
  } else {
    console.log('WARNING: dist folder not found after build');
  }
});