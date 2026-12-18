/**
 * @license BSD 3-Clause License
 *
 * @copyright Copyright (c) 2023-2024, TuneURL Inc.
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are met:
 *
 * 1. Redistributions of source code must retain the above copyright notice, this
 *    list of conditions and the following disclaimer.
 *
 * 2. Redistributions in binary form must reproduce the above copyright notice,
 *    this list of conditions and the following disclaimer in the documentation
 *    and/or other materials provided with the distribution.
 *
 * 3. Neither the name of the copyright holder nor the names of its
 *    contributors may be used to endorse or promote products derived from
 *    this software without specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
 * AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
 * IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
 * FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
 * DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
 * SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
 * CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
 * OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
 * OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */
/*
 * TuneURL demo player (integration example)
 *
 * The demo page around the SDK: station picker, play button, spinner, login
 * token, and the Yes / No pop-up that shows a recognized turl and closes
 * after 7 seconds. This is the part a station replaces with its own player
 * and branding. It uses tuneurl-sdk.js, which must be loaded first.
 *
 * Page flow: the JSP calls startCanvas() and getStreamURL() on load.
 * startCanvas() loads the trigger sound, starts AudioStreamPlayer and the
 * ContinuousCaller loops from the SDK, and every 100 ms calls
 * showPopupByAudioStream() to show the pop-up for a found turl.
 */
"use strict";
document.addEventListener('DOMContentLoaded', function () {
    // Select the first item in the dropdown
    let firstItem = document.querySelector('.dropdown-item');

    // Highlight the first item as active
    firstItem.classList.add('active');
    document.getElementById('selectedItem').textContent = firstItem.textContent;

});
const APP_TITLE = "Audio Demo Test";
async function getStreamURL() {
    let streamUrl;
    document.querySelectorAll('.dropdown-item').forEach(item => {
        item.addEventListener('click', async function (event) {
            event.preventDefault(); // Prevent default link behavior
            // Get the clicked item
            let selectedItem = this;

            // Update the selected value display
            document.getElementById('selectedItem').textContent = selectedItem.textContent;

            document.getElementById("logoImage").src = selectedItem.getAttribute('data-src');
            // Optionally, highlight the selected item (remove from other items)
            document.querySelectorAll('.dropdown-item').forEach(i => i.classList.remove('active'));
            selectedItem.classList.add('active');
            LOAD_FROM_THIS_URL = selectedItem.getAttribute('data-value');
            console.log(selectedItem.getAttribute('data-value'));  // Logs the text of the clicked item
            streamUrl = LOAD_FROM_THIS_URL;
            console.log("streamUrl 1st ", streamUrl);
            await startCanvas();
        });
    });
    console.log("streamUrl 2nd ", streamUrl);
    return streamUrl;
}
//=======================================================================
// back end C process to show / hide modal
var timerForPopupToHideModal = null;
var modalPopupElement = null;
function getModalPopupElement() {
    if (modalPopupElement === null) {
        modalPopupElement = jQuery("div#thisModal")
    }
    return modalPopupElement
}

function convertMillisecondsToTime(ms) {
    // Calculate total seconds
    let totalSeconds = Math.floor(ms / 1000);

    // Calculate minutes and seconds
    let minutes = Math.floor(totalSeconds / 60);
    let seconds = totalSeconds % 60;

    // Pad minutes and seconds with leading zeros if needed
    minutes = minutes.toString().padStart(2, '0');
    seconds = seconds.toString().padStart(2, '0');

    return `${minutes}:${seconds}`;
}

function updatePocTitle(totalPlayTime) {
    var content = convertMillisecondsToTime(totalPlayTime);
    document.getElementById("pocTitle").innerHTML = content;
}

function procToTerminatePopupModal() {
    if (timerForPopupToHideModal !== null) {
        clearTimeout(timerForPopupToHideModal);
        timerForPopupToHideModal = null
    }
    getModalPopupElement().modal("hide");
    activeUrl = null;
    liveState = LIVE_WAIT_NEXT_TRIGGER;
}

async function activateChannelModal(btnumber, title) {
    console.log("currentTag", currentTag);
    if (!navigator.webdriver) {
        // report api
        reportUserInteraction(currentTag.id, "heard");

        getModalPopupElement().modal("show");
        jQuery(".modal-title").html(title);
        timerForPopupToHideModal = setTimeout(procToTerminatePopupModal, 7e3);
        console.log('Running in real browser');
    } else {
        console.log('Running in headless mode so skipping modal activation');
        // If running in headless mode, we can directly execute the channel modal without showing the popup
    }
    return true
}

function displaySpinner(isDisplay) {
    if (isDisplay) {
        spinnerGif.style = "display:block"
    } else {
        spinnerGif.style = "display:none"
    }
}

function executeChannelModal(iRef, noFocus) {
    if (parseInt(iRef) > 0) {
        reportUserInteraction(currentTag.id, "interested");
        if (activeUrl) {
            if (noFocus) {
                window.open(activeUrl, "_blank", 'noopener,noreferrer');
            } else {
                window.open(activeUrl, "_blank").focus();
            }

        }
        activeUrl = null;
    } else {
        reportUserInteraction(currentTag.id, "uninterested");
    }
    procToTerminatePopupModal();
}

async function showPopupByAudioStream(totalPlayTime) {
    if (timerForPopupToHideModal !== null) return; // popup already visible

    let threshold = 15000;

    for (let i = 0; i < activeAudioTags.liveTags.length; i++) {
        let diff = totalPlayTime - activeAudioTags.liveTags[i].dataPosition;

        if (diff > 0 && diff <= threshold) {
            activeUrl = activeAudioTags.liveTags[i].info;
            currentTag = activeAudioTags.liveTags[i];
            console.log(" Tuneurl.type ", activeAudioTags.liveTags[i].type);
            console.log(" activeUrl ", activeUrl);
            if (activeAudioTags.liveTags[i].type !== "API_call") {
                activeAudioTags.liveTags.splice(i, 1);
                activateChannelModal(0, currentTag.description);
            } else {
                activeAudioTags.liveTags.splice(i, 1);
                executeChannelModal(1, true);
            }

            break;
        }
    }
}

// =============================================
function showHidePlayButton(isDisplay) {
    if (isDisplay) {
        playButtonObject.style = "display:block"
    } else {
        playButtonObject.style = "display:none"
    }
}

async function playonclick() {
    if (!audioStreamPlayer.isPlaying) {
        try {
            await audioStreamPlayer.play();
            // setButtonPlayOrPause(false);
        } catch (error) {
            console.error(`Error streaming audio play: ${error}`);
        }
    }
    else {
        try {
            await audioStreamPlayer.pause();
            // setButtonPlayOrPause(true);
        } catch (error) {
            console.error(`Error streaming audio pause: ${error}`);
        }
    }

    return true
}

async function doLogin() {
    var element = document.getElementById("usertoken");
    var data = element.value || "${token}";
    isJWTloaded = false;
    if (data !== "${token}") {
        userToken = data;
        isJWTloaded = true;
        console.log(JSON.stringify({
            userId: 17001002,
            JWT: userToken
        }))
    }
}

function initVariables() {
    triggerAudioData = null;
    spinnerGif = document.getElementById("spinner");
    playButtonObject = document.getElementById("play");
    consecutiveMatchCount = 0;
    adaptiveNoiseFloor = null;
    noiseFloorCalibrationBuffer.length = 0;
}

async function startCanvas() {
    console.log("startCanvas");
    initVariables();
    displaySpinner(true);
    console.log("LOAD_FROM_THIS_URL 4th ", LOAD_FROM_THIS_URL);
    await doLogin();
    if (isJWTloaded) {
        const isSharpStream = LOAD_FROM_THIS_URL.includes("direct.sharp-stream.com/live");
        const trigger_url = isSharpStream ? ttns_triggersound_url : LIBRETIME_TRIGGERSOUND_AUDIO_URL;
        await initTriggerAudio(trigger_url);
        if (IF_LOAD_FROM_URL) {
            audioStreamURL = new URLSearchParams(window.location.search).get('streamUrl') || LOAD_FROM_THIS_URL;
        } else {
            audioStreamURL = TEST_MP3_FILE;
        }
        audioStreamPlayer = new AudioStreamPlayer(audioStreamURL, audioStream_load);

        const caller = new ContinuousCaller();

        // start process A to generate the dataEntry of STREAM_DURATION
        caller.start_generateDataEntries();
        caller.addEventListener('generateDataEntries_end', () => {
            caller.start_generateDataEntries();
        });
        // start process B to find the trigerSound
        caller.start_findTriggerSound();
        caller.addEventListener('findTriggerSound_end', () => {
            caller.start_findTriggerSound();
        });

        // start process C to show pop-up/notification by the TurnUrlTags
        setInterval(() => showPopupByAudioStream(audioStreamPlayer.totalPlayTime), 100);
        showHidePlayButton(true);
    }
    displaySpinner(false)
}
