This mapping allows using the Akai Professional AMX controller with Mixxx DJ software.
Every control does what is printed on the controller; the red labels are the SHIFT functions.
I would appreciate any feedback, suggestions for changes or improvement.

It contains work from the earlier AMX mappings of the
[Mixxx forum](https://mixxx.discourse.group/t/akai-amx-mapping-thread/15378)
by Prism, deresh, msweeney, rootzoll, lucky0, ufocia and nPrevail, and hardware facts from the
[mapping by Floris Vedder](https://github.com/FlorisVedder/Mixxx-Controller-Mapping-Akai-AMX).

# Where to get Mixxx
Download and install Mixxx DJ software from [Mixxx website](https://mixxx.org/)  
The mapping requires Mixxx 2.5 or later.

# How to install the mapping
- Copy the 2 files `Akai AMX.midi.xml` and `Akai-AMX-scripts.js` to the "Controllers" folder of Mixxx:

|OS|Folder location|
|---|---|
|GNU/Linux| `/home/<username>/.mixxx/controllers` |
|OS X| `/Users/<username>/Library/Containers/org.mixxx.mixxx/Data/Library/Application Support/Mixxx/controllers` |
|Windows| `C:\Users\<username>\AppData\local\Mixxx\controllers` |

- If you installed an older AMX mapping, remove it from that folder (for example `AMX.midi.xml`), so that only one mapping is called "Akai AMX".
- Restart Mixxx
- Go to settings / controllers, find your controller and assign the mapping to it.

# How to use the controller with this mapping

Please read [the user manual](source/hardware/controllers/akai_amx.rst)

# Hardware test

`Akai AMX hwtest.midi.xml` and `Akai-AMX-hwtest-scripts.js` are a separate mapping that logs every input of the controller, tests its lights and looks for MIDI codes. It shows up in Mixxx as **Akai AMX (hardware test)**. See [HARDWARE-TEST.md](HARDWARE-TEST.md).

# Development
The manual page and its schematic follow the layout of the [Mixxx manual repository](https://github.com/mixxxdj/manual) (`source/hardware/controllers/` and `source/_static/controllers/`), so they can be copied there as they are.

The same checks as the Mixxx repository run with [pre-commit](https://pre-commit.com/):
```sh
pipx install pre-commit
pre-commit install
pre-commit run --all-files
```
