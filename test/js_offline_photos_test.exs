defmodule Etcher.JsOfflinePhotosTest do
  @moduledoc """
  Runs `test/js/offline_photos_test.js`: photos kept on the device in offline mode until
  an uploader stores them; a failed upload keeps them.
  Skipped when node isn't on PATH.
  """
  use ExUnit.Case, async: true

  @script Path.expand("js/offline_photos_test.js", __DIR__)

  test "photos wait on the device until they are stored" do
    case System.find_executable("node") do
      nil ->
        IO.puts("\n[skip] node not found — skipping etcher.js offline photo checks")
        assert true

      node ->
        {output, status} = System.cmd(node, [@script], stderr_to_stdout: true)
        assert status == 0, "offline photo checks failed:\n\n#{output}"
    end
  end
end
