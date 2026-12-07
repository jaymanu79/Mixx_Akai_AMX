.. The 3 role lines below are only for the preview on GitHub, which doesn't
   know the roles of the Mixxx manual: remove them when copying this page to
   the Mixxx manual repository.

.. role:: hwlabel(strong)
.. role:: guilabel(emphasis)
.. role:: menuselection(emphasis)

Akai Professional AMX
=====================

The Akai Professional AMX is a compact 2-channel DJ controller with an integrated audio interface, designed as a companion for digital vinyl systems (DVS).
It is powered by USB.

Unlike a DJ mixer, it doesn't mix any sound by itself: every knob and fader, including :hwlabel:`MASTER`, :hwlabel:`CUE GAIN` and :hwlabel:`CUE MIX`, only sends MIDI to Mixxx, and Mixxx does the mixing.
The VU meters are driven by Mixxx too.

Outputs:

- :hwlabel:`OUTPUT`: RCA main output on the rear panel.
- Headphones: 3.5 mm jack on the front panel. Its volume is set by :hwlabel:`CUE GAIN`, and the :hwlabel:`CUE MIX` knob blends PFL and Main.

Inputs, on the rear panel:

- :hwlabel:`INPUT 1` and :hwlabel:`INPUT 2` (RCA), each with a :hwlabel:`LINE` / :hwlabel:`PHONO` switch on the top panel, and a :hwlabel:`GND` terminal for the turntable ground wire.

The mapping requires Mixxx 2.5 or later.

The audio interface and the controller are class compliant on macOS and Linux: no driver is needed. On Windows, Akai provides an ASIO driver.

.. figure:: ../../_static/controllers/akai_amx.svg
   :align: center
   :width: 50%
   :figwidth: 100%
   :alt: Akai Professional AMX: rear, top and front panels
   :figclass: pretty-figures

   Akai Professional AMX: rear panel (seen from behind), top panel and front panel

Useful links
------------

- `Akai Professional AMX user guide (PDF) <https://cdn.inmusicbrands.com/akai/amx/AMX-User-Guide-v1.1.pdf_bab6bf4a33cd533bfcffe010e172abba.pdf>`__
- `Mapping source and details on GitHub <https://github.com/jaymanu79/Mixx_Akai_AMX>`__
- `Forum thread <https://mixxx.discourse.group/t/akai-amx-mapping-thread/15378>`__

Audio Setup
-----------

The audio interface is set up in :menuselection:`Preferences --> Sound Hardware --> Output`.

========== ============== =============
Output     Device         Channel
========== ============== =============
Main       AMX            Channel 1 - 2
Headphones AMX            Channel 3 - 4
========== ============== =============

The RCA inputs are sent to the computer, and can be used in :menuselection:`Preferences --> Sound Hardware --> Input`:

============= ================== ============================================================
Channel       Content            Mixxx input
============= ================== ============================================================
Channel 1 - 2 :hwlabel:`INPUT 1` :guilabel:`Vinyl Control 1` and / or :guilabel:`Auxiliary 1`
Channel 3 - 4 :hwlabel:`INPUT 2` :guilabel:`Vinyl Control 2` and / or :guilabel:`Auxiliary 2`
============= ================== ============================================================

Set the :hwlabel:`LINE` / :hwlabel:`PHONO` switch of each input according to the source: :hwlabel:`PHONO` for a turntable, :hwlabel:`LINE` for a CD player or a media player.
In :hwlabel:`PHONO` position, the input goes through a turntable preamplifier, which saturates with line levels.

Mapping
-------

Every control does what is printed on the controller. The functions printed in red on the controller are reached by holding :hwlabel:`SHIFT`.

When the mapping starts, Mixxx takes the current position of every fader and knob of the controller, and of the :hwlabel:`XFADE REV` switch, so they're in sync from the start.
After that, the faders and knobs have soft takeover: if Mixxx changes a value by itself (a change with the mouse, for instance), the control only takes over once it reaches the value of Mixxx, so the sound doesn't jump.

Mixer
~~~~~

========================================================= ==========================================================================================
Control                                                   Function
========================================================= ==========================================================================================
:hwlabel:`GAIN`                                           channel gain
:hwlabel:`SHIFT` + :hwlabel:`GAIN` (:hwlabel:`PITCH`)     tempo: 0.1 % per step, and further when turned fast
:hwlabel:`TREBLE` / :hwlabel:`MID` / :hwlabel:`BASS`      equalizer
:hwlabel:`FILTER`                                         quick effect of the deck (the filter by default): low-pass to the left, high-pass to the right
line faders                                               channel volume
crossfader                                                crossfader
:hwlabel:`XFADE REV`                                      crossfader reverse (hamster style)
:hwlabel:`XFADE CURVE` (front panel)                      crossfader curve, from smooth (left) to sharp cut (right). See `Mapping options`_
:hwlabel:`MASTER`                                         main gain
:hwlabel:`CUE GAIN`                                       headphone gain
:hwlabel:`CUE MIX`                                        headphone mix (PFL / Main)
PFL buttons (headphones icon)                             headphone cue
========================================================= ==========================================================================================

The PFL buttons are toggled by the controller itself, and Mixxx follows their state.
Pressing a PFL button switches off the other one; to hear both channels in the headphones, press both PFL buttons together.
The controller doesn't report the PFL state when the mapping starts: if Mixxx and the controller disagree, press the PFL button twice.

The VU meters show the level of each channel and of the main output (left and right) on the green and orange LEDs.
The red LED (with the whole meter) only lights when the signal clips.

Decks
~~~~~

========================================================= ======================================================================================
Control                                                   Function
========================================================= ======================================================================================
:hwlabel:`PLAY`                                           play / pause
:hwlabel:`SHIFT` + :hwlabel:`PLAY` (:hwlabel:`STTR`)      stutter: play from the cue point; each press while playing jumps back to the cue point
:hwlabel:`CUE`                                            cue
:hwlabel:`SHIFT` + :hwlabel:`CUE`                         back to the start of the track
:hwlabel:`SYNC`                                           tap: sync once. Hold: sync lock (the LED stays on). Press again to disable sync lock
:hwlabel:`SHIFT` + :hwlabel:`SYNC` (:hwlabel:`SYNC OFF`)  disable sync lock
:hwlabel:`LOAD`                                           load the selected track. The LED is on while a track is loaded
:hwlabel:`SHIFT` + :hwlabel:`LOAD`                        instant doubles: load the track of the other deck, at the same position
========================================================= ======================================================================================

When a track is playing within the end-of-track warning time (set in :menuselection:`Preferences --> Waveforms --> End of track warning`), the :hwlabel:`LOAD`, :hwlabel:`SYNC`, :hwlabel:`CUE` and :hwlabel:`PLAY` LEDs of the deck blink together.

Search
~~~~~~

Hold :hwlabel:`SEARCH 1` or :hwlabel:`SEARCH 2` and turn :hwlabel:`BROWSE` to move through the track of deck 1 or 2:

================================================================== =========================================== =======================================
Action                                                             Deck paused                                 Deck playing
================================================================== =========================================== =======================================
:hwlabel:`SEARCH` + turn :hwlabel:`BROWSE`                         move through the track (0.05 s per step)    nudge (bend the tempo for a moment)
:hwlabel:`SEARCH` + :hwlabel:`SHIFT` + turn :hwlabel:`BROWSE`      move through the track (1 s per step)       jump by beats (1 beat per step)
================================================================== =========================================== =======================================

A short :hwlabel:`SHIFT` + :hwlabel:`SEARCH` press (:hwlabel:`DVS`), without turning :hwlabel:`BROWSE`, switches vinyl control on or off for the deck.
Vinyl control must be set up in :menuselection:`Preferences --> Sound Hardware --> Input` (see `Audio Setup`_).

Library
~~~~~~~

========================================================= ===================================================================
Control                                                   Function
========================================================= ===================================================================
turn :hwlabel:`BROWSE`                                    move up/down
:hwlabel:`SHIFT` + turn :hwlabel:`BROWSE`                 page up/down
push :hwlabel:`BROWSE`                                    change focus zone (:hwlabel:`TAB`)
:hwlabel:`SHIFT` + push :hwlabel:`BROWSE`                 open the selected item (expand a sidebar item)
:hwlabel:`PANEL`                                          show the effects, then the samplers, then the microphones and auxiliary inputs, then none. The LED is on while one of them is shown
:hwlabel:`SHIFT` + :hwlabel:`PANEL`                       maximize the library
========================================================= ===================================================================

Touch mode
~~~~~~~~~~

The :hwlabel:`TOUCH` button switches the touch mode on and off. It is handled by the controller itself, which lights the button while touch mode is on.
In touch mode, the :hwlabel:`BROWSE`, :hwlabel:`TREBLE`, :hwlabel:`MID`, :hwlabel:`BASS` and :hwlabel:`FILTER` knobs react when they are touched.
The whole knob is sensitive, not only its top, so switch touch mode off when you only want to turn the knobs.

============================================================== ======================================================================================================
Action                                                         Effect
============================================================== ======================================================================================================
touch :hwlabel:`TREBLE` / :hwlabel:`MID` / :hwlabel:`BASS`     kill the band while touched
touch :hwlabel:`FILTER`                                        loop roll while touched: 1 beat with the knob at the centre, then 1/2, 1/4, 1/8 and 1/16 beat as the knob moves away from the centre, on either side
touch and turn :hwlabel:`FILTER`                               the filter and the loop roll size change together, for a build-up
short touch on :hwlabel:`BROWSE`                               start the preview of the selected track in the preview deck (headphones only), or stop it
touch and turn :hwlabel:`BROWSE` while the preview plays       move through the previewed track (2 s per step, 10 s with :hwlabel:`SHIFT`)
============================================================== ======================================================================================================

The preview starts at 1/3 of the track by default (see `Mapping options`_).
While the preview plays, :hwlabel:`BROWSE` moves through the previewed track: stop the preview with a short touch to move in the library again.

Mapping options
~~~~~~~~~~~~~~~

The options of the mapping are in :menuselection:`Preferences --> Controllers`, after selecting the AMX. Hover an option to see its description.

:guilabel:`Deck LEDs blink at the end of the track` (on by default)
   The :hwlabel:`LOAD`, :hwlabel:`SYNC`, :hwlabel:`CUE` and :hwlabel:`PLAY` LEDs of a deck blink together when its track is about to end.

:guilabel:`XFADE CURVE knob sets the crossfader curve` (on by default)
   The :hwlabel:`XFADE CURVE` knob sets the crossfader curve of Mixxx, from smooth (left) to sharp cut (right), in place of the crossfader curve slider of :menuselection:`Preferences --> Mixer`.
   Without this option, the knob does nothing and the curve is set in the preferences.

:guilabel:`Preview start when touching BROWSE` (1/3 of the track by default)
   Where the preview starts when :hwlabel:`BROWSE` is touched: start, 1/4, 1/3 or middle of the track.
