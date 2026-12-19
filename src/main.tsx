import { render } from 'preact';
import './ui/styles';
import { App } from './ui/App';
import { registerOffline } from './offline';

render(<App />, document.getElementById('app')!);
registerOffline();
